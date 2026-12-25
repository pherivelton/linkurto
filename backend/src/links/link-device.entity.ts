import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Link } from './link.entity.js';

/**
 * Um aparelho que abriu um link, com os dados do último acesso. O que não deu
 * para descobrir fica null.
 */
@Entity('link_devices')
@Unique(['linkId', 'deviceId'])
export class LinkDevice {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'integer' })
  linkId: number;

  @ManyToOne(() => Link, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'linkId' })
  link?: Link;

  // O código do cookie. Nunca sai em uma resposta.
  @Column({ type: 'uuid' })
  deviceId: string;

  @Column({ type: 'inet', nullable: true })
  ip: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  deviceType: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  deviceModel: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  os: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  browser: string | null;

  // Estimados pelo IP, assim como a latitude e a longitude.
  @Column({ type: 'varchar', length: 100, nullable: true })
  city: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  state: string | null;

  @Column({ type: 'real', nullable: true })
  latitude: number | null;

  @Column({ type: 'real', nullable: true })
  longitude: number | null;

  @Column({ type: 'integer', default: 1 })
  clicks: number;

  @CreateDateColumn({ type: 'timestamptz' })
  firstSeenAt: Date;

  @Column({ type: 'timestamptz', default: () => 'now()' })
  lastSeenAt: Date;
}
