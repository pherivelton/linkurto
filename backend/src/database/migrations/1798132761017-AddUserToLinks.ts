import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddUserToLinks1798132761017 implements MigrationInterface {
  name = 'AddUserToLinks1798132761017';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "links" ADD "userId" integer`);
    await queryRunner.query(
      `CREATE INDEX "IDX_56668229b541edc1d0e291b4c3" ON "links"  ("userId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "links" ADD CONSTRAINT "FK_56668229b541edc1d0e291b4c3b" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "links" DROP CONSTRAINT "FK_56668229b541edc1d0e291b4c3b"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_56668229b541edc1d0e291b4c3"`,
    );
    await queryRunner.query(`ALTER TABLE "links" DROP COLUMN "userId"`);
  }
}
