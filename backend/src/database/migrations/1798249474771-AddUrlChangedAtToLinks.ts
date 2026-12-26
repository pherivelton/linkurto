import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUrlChangedAtToLinks1798249474771 implements MigrationInterface {
  name = 'AddUrlChangedAtToLinks1798249474771';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "links" ADD "urlChangedAt" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "links" DROP COLUMN "urlChangedAt"`);
  }
}
