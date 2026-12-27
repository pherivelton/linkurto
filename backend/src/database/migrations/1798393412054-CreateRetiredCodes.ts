import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRetiredCodes1798393412054 implements MigrationInterface {
  name = 'CreateRetiredCodes1798393412054';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "retired_codes" ("hash" bytea NOT NULL, CONSTRAINT "PK_ca94069fa8ed5d615a3ae1e2bad" PRIMARY KEY ("hash"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "retired_codes"`);
  }
}
