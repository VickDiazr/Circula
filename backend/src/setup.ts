import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export function configureApp(app: INestApplication, withDocs = true): void {
  app.setGlobalPrefix('api/v1');
  app.enableCors();
  if (withDocs) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('API de Circula').setVersion('1.0').addBearerAuth().build(),
    );
    SwaggerModule.setup('api/docs', app, document);
  }
}
