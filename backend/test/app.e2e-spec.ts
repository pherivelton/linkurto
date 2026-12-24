import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module.js';

describe('App (e2e)', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('usa o banco de testes, e não o de desenvolvimento', async () => {
    const [row] = await app
      .get(DataSource)
      .query<{ name: string }[]>('SELECT current_database() AS name');
    expect(row.name).toMatch(/_test$/);
  });

  afterEach(async () => {
    await app.close();
  });
});
