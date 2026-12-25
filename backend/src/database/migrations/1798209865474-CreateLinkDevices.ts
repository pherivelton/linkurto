import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLinkDevices1798209865474 implements MigrationInterface {
  name = 'CreateLinkDevices1798209865474';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "link_devices" ("id" SERIAL NOT NULL, "linkId" integer NOT NULL, "deviceId" uuid NOT NULL, "ip" inet, "deviceType" character varying(20), "deviceModel" character varying(100), "os" character varying(50), "browser" character varying(50), "city" character varying(100), "state" character varying(100), "latitude" real, "longitude" real, "clicks" integer NOT NULL DEFAULT '1', "firstSeenAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "lastSeenAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_1320a2b6e87c1c1f6ec7b577364" UNIQUE ("linkId", "deviceId"), CONSTRAINT "PK_c676664d09b4d5cf033e8417613" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "link_devices" ADD CONSTRAINT "FK_1bf6d159a1c606eceb865d21986" FOREIGN KEY ("linkId") REFERENCES "links"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "link_devices" DROP CONSTRAINT "FK_1bf6d159a1c606eceb865d21986"`,
    );
    await queryRunner.query(`DROP TABLE "link_devices"`);
  }
}
