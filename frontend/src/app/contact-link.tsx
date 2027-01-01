import { contactEmail } from "@/lib/contact";

export function ContactLink() {
  const email = contactEmail();
  return (
    <a
      href={`mailto:${email}`}
      className="link break-all"
    >
      {email}
    </a>
  );
}
