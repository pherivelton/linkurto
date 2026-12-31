import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  html,
  InMemoryMailTransport,
  MailConnectionError,
  MailModule as NestMailModule,
  MailRecipientsRejectedError,
  MailTimeoutError,
} from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { MailService } from './mail.service.js';

describe('MailService', () => {
  const mailbox = new InMemoryMailTransport();
  let mail: MailService;
  let config: ConfigService;

  beforeEach(async () => {
    mailbox.clear();
    config = new ConfigService({ MAIL_DAILY_LIMIT: 30 });
    const moduleRef = await Test.createTestingModule({
      imports: [
        NestMailModule.forRoot({
          transport: mailbox,
          from: 'nao-responda@exemplo.com',
          retry: false,
        }),
        ThrottlerModule.forRoot([]),
      ],
      providers: [MailService, { provide: ConfigService, useValue: config }],
    }).compile();
    mail = moduleRef.get(MailService);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const times = async (count: number, request: () => Promise<void>) => {
    for (let i = 0; i < count; i++) await request();
  };
  const blocked = { status: 429, message: expect.stringContaining('1 hora') };

  it('um e-mail recebe 3 mensagens de recuperação por hora', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const request = (email: string, ip: string) =>
      mail.countRequest('recovery', email, ip);
    await request('ana@exemplo.com', '203.0.113.1');
    await request('ANA@exemplo.com', '203.0.113.2');
    await request('ana@exemplo.com', '203.0.113.3');

    await expect(
      request('Ana@exemplo.com', '203.0.113.4'),
    ).rejects.toMatchObject(blocked);
    await request('ze@exemplo.com', '203.0.113.4');

    vi.setSystemTime(Date.now() + 60 * 60 * 1000 + 1);
    await request('ana@exemplo.com', '203.0.113.4');
  });

  it('pedidos com ana+1@ não gastam os de ana@, que não receberia nada', async () => {
    const request = (email: string) =>
      mail.countRequest('recovery', email, '203.0.113.1');
    await times(3, () => request('ana+1@exemplo.com'));
    await expect(request('ana+1@exemplo.com')).rejects.toMatchObject(blocked);

    await request('ana@exemplo.com');
  });

  it('esgotar os cadastros de um e-mail não impede a recuperação', async () => {
    await times(3, () =>
      mail.countRequest('sign-up', 'ana@exemplo.com', '203.0.113.1'),
    );
    await expect(
      mail.countRequest('sign-up', 'ana@exemplo.com', '203.0.113.1'),
    ).rejects.toMatchObject(blocked);

    await times(3, () =>
      mail.countRequest('recovery', 'ana@exemplo.com', '203.0.113.2'),
    );
  });

  it.each([
    ['um IPv4', '203.0.113.1', '::ffff:203.0.113.1'],
    // Quem tem um IPv6 costuma ter a rede /64 inteira.
    ['a mesma rede IPv6', '2001:db8::1', '2001:db8::2'],
    // Um texto diferente a cada vez não pode escapar do limite.
    ['o que não é um IP', 'texto-1', 'texto-2'],
  ])('%s provoca 10 por hora, somando tudo', async (_, first, second) => {
    let account = 0;
    const next = () => `conta${account++}@exemplo.com`;
    await times(5, () => mail.countRequest('recovery', next(), first));
    await times(5, () => mail.countRequest('sign-up', next(), second));

    await expect(
      mail.countRequest('recovery', next(), second),
    ).rejects.toMatchObject(blocked);
    await mail.countRequest('recovery', next(), '198.51.100.1');
  });

  describe('em 24 horas', () => {
    const HOUR = 60 * 60 * 1000;
    const today = { status: 429, message: expect.stringContaining('amanhã') };
    let person = 0;
    /** Cada pedido é de outro e-mail, para só o limite do endereço contar. */
    const from = (ip: string, kind: 'recovery' | 'sign-up' = 'recovery') =>
      mail.countRequest(kind, `conta${person++}@exemplo.com`, ip);

    beforeEach(() => {
      config.set('MAIL_DAILY_LIMIT', 300); // Para o geral não acabar antes.
      vi.useFakeTimers({ toFake: ['Date'] });
    });

    it('um endereço faz 10 pedidos de cada tipo', async () => {
      const ip = '203.0.113.1';
      await times(10, () => from(ip));
      vi.setSystemTime(Date.now() + HOUR + 1);

      await expect(from(ip)).rejects.toMatchObject(today);
      // O recusado não gasta os 10 por hora, que somam os dois tipos.
      await times(10, () => from(ip, 'sign-up'));
      await from('203.0.113.2');

      vi.setSystemTime(Date.now() + 23 * HOUR);
      await from(ip);
    });

    it('um bloco IPv6 /48 faz 30 de cada tipo, sem contar os recusados', async () => {
      await times(10, () => from('2001:db8:0:1::1'));
      // Recusados pelo limite do endereço: não gastam o do bloco.
      await times(20, () =>
        expect(from('2001:db8:0:1::1')).rejects.toMatchObject({ status: 429 }),
      );
      await times(10, () => from('2001:db8:0:2::1'));
      await times(10, () => from('2001:db8:0:3::1'));

      await expect(from('2001:db8:0:4::1')).rejects.toMatchObject(today);
      // Os pedidos de um tipo não impedem os do outro.
      await from('2001:db8:0:4::1', 'sign-up');
      await from('2001:db8:1::1');
    });
  });

  describe('limite geral de 30 em 24 horas', () => {
    let person = 0;
    const ask = (kind: 'recovery' | 'sign-up', n = person++) =>
      mail.countRequest(kind, `p${n}@exemplo.com`, `198.51.100.${n}`);
    const full = { status: 429, message: expect.stringContaining('amanhã') };

    beforeEach(() => {
      person = 0;
    });

    it.each([
      ['sign-up', 20, 'recovery'],
      ['recovery', 10, 'sign-up'],
    ] as const)('%s para em %i, e %s continua', async (kind, limit, other) => {
      const warn = vi.spyOn(Logger.prototype, 'warn').mockReturnValue();
      vi.useFakeTimers({ toFake: ['Date'] });
      await times(limit, () => ask(kind));

      await expect(ask(kind)).rejects.toMatchObject(full);
      await expect(ask(kind)).rejects.toMatchObject(full);
      await ask(other);
      // Uma vez só: um ataque não pode encher o log.
      expect(warn.mock.calls).toEqual([
        [expect.stringContaining('Limite diário'), { kind, limit }],
      ]);

      vi.setSystemTime(Date.now() + 24 * 60 * 60 * 1000 + 1);
      await ask(kind);
    });

    it('um pedido recusado pelo limite do e-mail não gasta o geral', async () => {
      vi.spyOn(Logger.prototype, 'warn').mockReturnValue();
      await times(3, () => ask('sign-up', 0));
      await times(5, () =>
        expect(ask('sign-up', 0)).rejects.toMatchObject(blocked),
      );

      person = 1;
      await times(17, () => ask('sign-up'));
      await expect(ask('sign-up')).rejects.toMatchObject(full);
    });
  });

  it('uma falha no envio sai no log, sem o e-mail nem o link', async () => {
    const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
    mailbox.failNext(
      new MailRecipientsRejectedError([
        {
          address: 'ana@exemplo.com',
          code: 550,
          response: '<ana@exemplo.com> desconhecido',
        },
      ]),
    );

    await mail.send({
      to: 'ana@exemplo.com',
      subject: 'Assunto',
      html: html`<a href="https://exemplo.com/nova-senha#token=segredo"
        >Abrir</a
      >`,
    });

    expect(log.mock.calls).toEqual([
      [
        'Não foi possível enviar um e-mail',
        {
          subject: 'Assunto',
          reason: 'MailRecipientsRejectedError 550 permanente',
        },
      ],
    ]);
  });

  it.each([
    [
      new MailConnectionError('falhou', {
        permanent: false,
        cause: Object.assign(new Error(), { code: 'ECONNREFUSED' }),
      }),
      'MailConnectionError ECONNREFUSED',
    ],
    [
      new MailConnectionError('sem STARTTLS', { permanent: true }),
      'MailConnectionError permanente',
    ],
    [new MailTimeoutError('greeting', 1000), 'MailTimeoutError greeting'],
  ])(
    'o log diz o motivo de uma falha de conexão: %s',
    async (error, reason) => {
      const log = vi.spyOn(Logger.prototype, 'error').mockReturnValue();
      mailbox.failNext(error);

      await mail.send({ to: 'ana@exemplo.com', subject: 'Oi', text: 'Oi' });

      expect(log.mock.calls).toEqual([
        ['Não foi possível enviar um e-mail', { subject: 'Oi', reason }],
      ]);
    },
  );
});
