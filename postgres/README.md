# PostgreSQL SkazKIDS

Порядок применения миграций:

1. `001_create_tables.sql` — прикладные таблицы.
2. `002_create_functions_and_triggers.sql` — ограничения, триггеры и функции.
3. `003_create_auth_tables.sql` — таблицы email-авторизации.
4. `004_create_analytics_tables.sql` — обезличенные AI-события, snapshots и alert state.
5. `005_allow_unknown_ai_cost.sql` — честное состояние неизвестной стоимости без подстановки нуля.
6. `006_recover_stale_generations.sql` — восстановление прерванных генераций.
7. `007_configure_subscription_models.sql` — обычный и премиум-тарифы с моделями для генерации серий.
8. `008_expand_child_age_range.sql` — допустимый возраст профиля от 1 до 99 лет, как в форме.
9. `009_request_child_deletion.sql` — отметка о заявке на удаление профиля.
10. `010_record_child_data_consent.sql` — версия и время согласия, время подтверждения полномочий представителя.

Приложение подключается ролью `skazkids_app`. Владельцем объектов остаётся
`skazkids_owner`. PostgreSQL слушает только `127.0.0.1:5432`.

Пользовательские данные и авторизация хранятся в этой базе на VPS.

## Удаление профилей

После девятой миграции установите в `/etc/systemd/system` файлы
`deploy/skazkids-child-deletion.service` и `deploy/skazkids-child-deletion.timer`.
Затем выполните `sudo systemctl daemon-reload` и
`sudo systemctl enable --now skazkids-child-deletion.timer`. Таймер обрабатывает
подтверждённые заявки каждые 15 минут. PostgreSQL каскадно удаляет связанные
с профилем сериалы и серии. Резервные копии удаляются по штатному графику ротации.

## Персональный безлимит

Из корня проекта на VPS выполнить:

```bash
sudo -u postgres psql --dbname=skazkids \
  --set=account_email='molchaniuk_pa@mail.ru' \
  --file=postgres/grant-unlimited-access.sql
```

Скрипт выдаёт существующему аккаунту отдельную бесплатную бессрочную подписку.
Повторный запуск не создаёт дубликатов. Платежи и подписки других пользователей
не изменяются. Доступ позволяет создавать любое количество сериалов по 8–16 серий;
лимит пяти профилей детей и защита от одновременных генераций сохраняются.
Разовый пакет из трёх серий остаётся отдельным предложением.

Применение на VPS из текущей локальной среды не подтверждено: SSH-ключ отклонён
сервером. Для выполнения нужен рабочий SSH-доступ либо консоль VPS.

После четвёртой миграции создайте отдельную минимально привилегированную роль
Analytics Service. Пароль передаётся `psql` и не сохраняется в Git:

```bash
sudo -u postgres psql --dbname=skazkids \
  --set=analytics_password='ЗНАЧЕНИЕ_ИЗ_SECRET_STORE' \
  --file=postgres/setup-analytics-role.sql
```

Строка подключения роли `skazkids_analytics` хранится во внешнем environment-файле.
