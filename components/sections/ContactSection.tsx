import s from "../../app/page.module.css";

interface ContactSectionProps {
  readonly title: string;
  readonly email: string;
}

export function ContactSection({ title, email }: ContactSectionProps) {
  return (
    <section id="contact" className={s.story}>
      <h2>{title}</h2>
      <a href={"mailto:" + email}>{email}</a>
    </section>
  );
}
