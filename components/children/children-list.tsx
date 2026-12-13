import Link from "next/link";
import { ChildDeletionButton } from "@/components/children/child-deletion-button";
import { MAX_CHILD_PROFILES } from "@/lib/config/children";
import type { ChildRecord } from "@/lib/types/database";
import styles from "@/app/children/profiles.module.css";

type ChildrenListProps = {
  childrenItems: ChildRecord[];
};

function formatGenderLabel(gender?: ChildRecord["gender"]) {
  if (gender === "girl") {
    return "Девочка";
  }

  if (gender === "boy") {
    return "Мальчик";
  }

  return "";
}

function formatAge(age: number) {
  const lastTwo = age % 100;
  const last = age % 10;

  if (lastTwo >= 11 && lastTwo <= 14) {
    return `${age} лет`;
  }

  if (last === 1) {
    return `${age} год`;
  }

  if (last >= 2 && last <= 4) {
    return `${age} года`;
  }

  return `${age} лет`;
}

const iconPaths = {
  edit: "m14 5 5 5M4 20l5-.8L20 8l-4-4L5 15z",
  age: "M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zm2-2v5m10-5v5M3 10h18",
  heart: "M12 20S3 14.5 3 8.5C3 4 9 2.5 12 7c3-4.5 9-3 9 1.5C21 14.5 12 20 12 20Z",
  people: "M3 21v-2a4 4 0 0 1 4-4h5a4 4 0 0 1 4 4v2m1-6a4 4 0 0 1 4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm6.5-8a4 4 0 0 1 0 8",
  note: "M8 19 3 21l1.5-5A8 8 0 0 1 3 11c0-4.5 4-8 9-8s9 3.5 9 8-4 8-9 8zm0-8h.1m3.9 0h.1m3.9 0h.1",
  book: "M12 6v14m0 0c-2-2-6-2.5-9-1V5c3-1.5 7-1 9 1 2-2 6-2.5 9-1v14c-3-1.5-7-1-9 1Z",
  plus: "M12 4v16M4 12h16",
  sparkle: "M12 2c1 6 3.2 8 9 10-5.8 1.7-8 4-9 10-1.7-6-4-8.3-9-10 5-2 7.3-4 9-10Z",
} as const;

function ProfileIcon({ name }: { name: keyof typeof iconPaths }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={iconPaths[name]} />
    </svg>
  );
}

function AddChildLink({ hasProfiles }: { hasProfiles: boolean }) {
  return (
    <Link href="/children/new" className={styles.add}>
      <span className={styles.addIcon}><ProfileIcon name="plus" /></span>
      <strong>Добавить профиль</strong>
      <span>{hasProfiles ? "Создайте профиль для ещё одного ребёнка" : "Создайте первый профиль ребёнка"}</span>
    </Link>
  );
}

const notes = [
  { icon: "book", title: "Персональные истории", description: "Возраст и интересы ребёнка учитываются при создании серий." },
  { icon: "people", title: "Знакомые герои", description: "Добавьте в профиль друзей, близких и питомцев." },
  { icon: "sparkle", title: "Связанные серии", description: "Каждая новая серия продолжает общую историю." },
] as const;

export function ChildrenList({ childrenItems }: ChildrenListProps) {
  if (childrenItems.length === 0) {
    return (
      <div className={styles.empty}>
        <AddChildLink hasProfiles={false} />
      </div>
    );
  }

  return (
    <div className={styles.grid}>
      <section className={styles.profiles} aria-label="Профили детей">
        {childrenItems.map((child) => (
          <article key={child.id} className={styles.parchment}>
            <header className={styles.cardHeading}>
              <h2>{[formatGenderLabel(child.gender), child.name].filter(Boolean).join(" ")}</h2>
              {!child.deletion_requested_at ? (
                <Link href={`/children/${child.id}`} aria-label={`Редактировать профиль «${child.name}»`} className={styles.edit}>
                  <ProfileIcon name="edit" />
                </Link>
              ) : null}
            </header>
            <dl className={styles.facts}>
              <div>
                <dt><ProfileIcon name="age" />Возраст</dt>
                <dd>{formatAge(child.age)}</dd>
              </div>
              <div>
                <dt><ProfileIcon name="heart" />Интересы</dt>
                <dd>{child.interests || "Пока не указаны"}</dd>
              </div>
              <div>
                <dt><ProfileIcon name="people" />Друзья и близкие</dt>
                <dd>{child.additional_context || "Пока не указаны"}</dd>
              </div>
              {child.fears ? (
                <div>
                  <dt><ProfileIcon name="note" />Что важно учитывать</dt>
                  <dd>{child.fears}</dd>
                </div>
              ) : null}
            </dl>

            {child.deletion_requested_at ? (
              <p className={styles.pending}>Удаление запланировано</p>
            ) : (
              <div className={styles.actions}>
                <Link href={`/children/${child.id}`} className={styles.open}>
                  <ProfileIcon name="book" />Открыть профиль
                </Link>
                <ChildDeletionButton childId={child.id} className={styles.remove} />
              </div>
            )}
          </article>
        ))}
      </section>

      <aside className={styles.sidebar} aria-label="Создание и использование профиля">
        {childrenItems.length < MAX_CHILD_PROFILES ? <AddChildLink hasProfiles /> : null}
        <ul className={styles.notes}>
          {notes.map((note) => (
            <li key={note.icon}>
              <span className={styles.noteIcon}><ProfileIcon name={note.icon} /></span>
              <div><strong>{note.title}</strong><p>{note.description}</p></div>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
