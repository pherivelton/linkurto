import { Entity, PrimaryColumn } from 'typeorm';

/** A marca de um código que já foi usado e não volta, ou a da chave (retired-codes.ts). */
@Entity('retired_codes')
export class RetiredCode {
  // Sem o código, a conta nem a data: a pessoa pediu para apagar tudo.
  @PrimaryColumn({ type: 'bytea' })
  hash: Buffer;
}
