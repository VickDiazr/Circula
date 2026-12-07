process.env['JWT_SECRET'] = 'secreto-de-pruebas-secreto-de-pruebas';
process.env['WEBHOOK_SECRET'] = 'secreto-webhook-de-pruebas';
process.env['STORAGE_DRIVER'] = 'memory';
process.env['MAIL_DRIVER'] = 'console';
process.env['DB_POOL_MAX'] ??= '1';
process.env['SCHEDULER_ENABLED'] = 'false';
process.env['PAYMENT_GATEWAY_TIMEOUT_MS'] = '200';
