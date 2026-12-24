import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Link } from './link.entity.js';

// Só o necessário para as estatísticas: nada de IP, navegador ou endereço
// completo de quem clicou.
@Entity('clicks')
@Index(['linkId', 'createdAt'])
export class Click {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer' })
  linkId: number;

  @ManyToOne(() => Link, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'linkId' })
  link?: Link;

  // O domínio do site anterior. Vazio: direto ou desconhecido.
  @Column({ type: 'varchar', length: 253, nullable: true })
  referrer: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
