import type { SessionRecord } from '@nestjs/authentication';
import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('sessions')
export class Session {
  /** SHA-256 do cookie; o cookie em si nunca é guardado. */
  @PrimaryColumn({ type: 'text' })
  id: string;

  // Texto e sem chave estrangeira: o pacote de login não sabe como é uma conta.
  @Index()
  @Column({ type: 'text' })
  userId: string;

  @Column({ type: 'timestamptz' })
  createdAt: Date;

  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'timestamptz' })
  lastActiveAt: Date;

  // As duas próximas não são usadas aqui, mas o contrato do pacote as exige.
  @Column({ type: 'text', nullable: true })
  mfa: SessionRecord['mfa'] | null;

  @Column({ type: 'jsonb', nullable: true })
  metadata: object | null;
}
