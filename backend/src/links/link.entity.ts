import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('links')
export class Link {
  @PrimaryGeneratedColumn()
  id: number;

  // A garantia de que não há códigos repetidos é do banco, não do código.
  @Column({ type: 'varchar', length: 16, unique: true })
  code: string;

  @Column({ type: 'text' })
  url: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
