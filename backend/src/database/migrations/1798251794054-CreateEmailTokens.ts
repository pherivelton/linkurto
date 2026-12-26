import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEmailTokens1798251794054 implements MigrationInterface {
  name = 'CreateEmailTokens1798251794054';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "email_tokens" ("id" text NOT NULL, "purpose" text NOT NULL, "userId" integer NOT NULL, "email" character varying(254) NOT NULL, "fingerprint" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_08abb3fa348e894c274a6730d35" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0a5e6c81093655b770eabd0460" ON "email_tokens"  ("userId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8c4c4689acc053705b2339494c" ON "email_tokens"  ("expiresAt") `,
    );
    await queryRunner.query(
      `ALTER TABLE "email_tokens" ADD CONSTRAINT "FK_0a5e6c81093655b770eabd04600" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "email_tokens" DROP CONSTRAINT "FK_0a5e6c81093655b770eabd04600"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_8c4c4689acc053705b2339494c"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_0a5e6c81093655b770eabd0460"`,
    );
    await queryRunner.query(`DROP TABLE "email_tokens"`);
  }
}
