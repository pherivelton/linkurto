import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

/** Um clique que abriu o link, mas não pôde ser gravado, e o motivo. */
@Entity('click_failures')
export class ClickFailure {
  @PrimaryGeneratedColumn()
  id: number;

  // Sem ligação com links: o problema pode estar lá.
  @Column({ type: 'varchar', length: 30 })
  linkCode: string;

  // Do PostgreSQL, como 53100 (disco cheio), ou da conexão, como ECONNRESET.
  @Column({ type: 'varchar', length: 50, nullable: true })
  errorCode: string | null;

  @Column({ type: 'varchar', length: 500 })
  message: string;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
