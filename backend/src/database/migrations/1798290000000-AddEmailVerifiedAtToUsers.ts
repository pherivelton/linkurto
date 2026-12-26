import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddEmailVerifiedAtToUsers1798290000000 implements MigrationInterface {
  name = 'AddEmailVerifiedAtToUsers1798290000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" ADD "emailVerifiedAt" TIMESTAMP WITH TIME ZONE`,
    );
    // As contas que já existem valem como confirmadas, ou ninguém mais entraria.
    await queryRunner.query(
      `UPDATE "users" SET "emailVerifiedAt" = "createdAt"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "emailVerifiedAt"`,
    );
  }
}
