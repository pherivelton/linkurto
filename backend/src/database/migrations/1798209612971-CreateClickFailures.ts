import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateClickFailures1798209612971 implements MigrationInterface {
  name = 'CreateClickFailures1798209612971';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "click_failures" ("id" SERIAL NOT NULL, "linkCode" character varying(30) NOT NULL, "errorCode" character varying(50), "message" character varying(500) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_bb481be281b86c9b4a614e5f0da" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "click_failures"`);
  }
}
