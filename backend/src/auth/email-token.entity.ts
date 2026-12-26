import type { EmailTokenRecord } from '@nestjs/authentication';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from 'typeorm';
import { User } from './user.entity.js';

/** Um link enviado por e-mail e ainda não usado. */
@Entity('email_tokens')
export class EmailToken {
  /** SHA-256 do código; o código em si nunca é guardado. */
  @PrimaryColumn({ type: 'text' })
  id: string;

  @Column({ type: 'text' })
  purpose: EmailTokenRecord['purpose'];

  @Index()
  @Column({ type: 'integer' })
  userId: number;

  // Some com a conta, mesmo que o pedido chegue no instante da exclusão.
  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ type: 'varchar', length: 254 })
  email: string;

  /** SHA-256 do hash da senha no envio: trocar a senha invalida o link. */
  @Column({ type: 'text', nullable: true })
  fingerprint: string | null;

  @Column({ type: 'timestamptz' })
  createdAt: Date;

  @Index()
  @Column({ type: 'timestamptz' })
  expiresAt: Date;
}
