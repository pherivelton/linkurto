import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddExpiresAtToLinks1798138697748 implements MigrationInterface {
  name = 'AddExpiresAtToLinks1798138697748';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "links" ADD "expiresAt" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "links" DROP COLUMN "expiresAt"`);
  }
}
