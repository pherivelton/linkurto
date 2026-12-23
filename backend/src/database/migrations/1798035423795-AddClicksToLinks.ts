import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddClicksToLinks1798035423795 implements MigrationInterface {
  name = 'AddClicksToLinks1798035423795';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "links" ADD "clicks" integer NOT NULL DEFAULT '0'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "links" DROP COLUMN "clicks"`);
  }
}
