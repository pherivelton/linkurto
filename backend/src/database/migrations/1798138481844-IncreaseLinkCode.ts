import type { MigrationInterface, QueryRunner } from 'typeorm';

export class IncreaseLinkCode1798138481844 implements MigrationInterface {
  name = 'IncreaseLinkCode1798138481844';

  // Escrita à mão: a gerada apagava a coluna e, com ela, os códigos em uso.
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "links" ALTER COLUMN "code" TYPE character varying(30)`,
    );
  }

  // Falha, sem perder nada, se já houver um código com mais de 16 caracteres.
  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "links" ALTER COLUMN "code" TYPE character varying(16)`,
    );
  }
}
