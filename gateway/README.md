# AI Gateway SkazKIDS

Минимальный stateless-сервис между московским backend и OpenAI.

## Сетевой контур

- приложение слушает только `127.0.0.1:3100`;
- Nginx на `80.173.68.144` принимает HTTPS на `443` только от московского VPS `82.146.58.231`;
- UFW разрешает подключения к `443/tcp` с того же московского IP;
- запросы требуют отдельный Bearer-секрет;
- PostgreSQL и постоянное хранилище отсутствуют.

## Telegram

Если прямой доступ к Telegram API недоступен, задайте на московском VPS
`TELEGRAM_RELAY_URL=https://80.173.68.144/telegram` и добавьте публичный
сертификат шлюза в `NODE_EXTRA_CA_CERTS` для приложения и бота.
Маршрут разрешает только `getMe`, `getUpdates` и `sendMessage`.
Шлюз принимает токен в заголовке и отключает журналирование этого маршрута.

## Секреты

`/etc/skazkids-ai-gateway/secrets.env`, владелец `root:skazgateway`, права `0640`:

```dotenv
GATEWAY_SHARED_SECRET=
OPENAI_API_KEY=
```

Обычная конфигурация хранится отдельно в `/etc/skazkids-ai-gateway/gateway.env`.
Для генерации серий по обоим тарифам укажите `OPENAI_MODELS=gpt-5.6-terra,gpt-6.2-sol`.
Полные prompt и response не записываются в журнал.
