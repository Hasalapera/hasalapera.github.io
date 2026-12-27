import type { Certification, PortfolioLabels } from "../../lib/content/types";
import { resolveMediaPath } from "../../lib/media/paths";
import { SectionFrame } from "../layout/SectionFrame";
import { CertificateSketch } from "../shared/CertificateSketch";
import s from "./Portfolio.module.css";

interface Props {
  title: string;
  items: readonly Certification[];
  labels: Pick<PortfolioLabels, "viewCertificate" | "verifyCertificate">;
}

export function CertificationsSection({ title, items, labels }: Props) {
  return <SectionFrame id="certifications" title={title} artwork={<CertificateSketch />}>
    <div className={s.certs}>
      {items.map(({ id, title, issuer, issueDate, expiryDate, credentialId, preview, verificationUrl }) =>
        <details key={id} name="certifications">
          <summary>
            <strong>{title}</strong>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M5 12h14M12 5v14"/>
            </svg>
          </summary>
          <div className={s.certDetails}>
            <p>{issuer}</p>
            {(issueDate || expiryDate) && <p>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                <rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v5m8-5v5"/>
              </svg>
              {issueDate && <time dateTime={issueDate}>{issueDate}</time>}
              {expiryDate && <> – <time dateTime={expiryDate}>{expiryDate}</time></>}
            </p>}
            {credentialId && <p><span aria-hidden="true">#</span><code>{credentialId}</code></p>}
            {(preview || verificationUrl) && <div className={s.actions}>
              {preview && <a href={resolveMediaPath(preview.src, process.env.NEXT_PUBLIC_BASE_PATH, "image")}
                target="_blank" rel="noreferrer">{labels.viewCertificate} ↗</a>}
              {verificationUrl && <a href={verificationUrl} target="_blank" rel="noreferrer">{labels.verifyCertificate} ↗</a>}
            </div>}
          </div>
        </details>
      )}
    </div>
  </SectionFrame>;
}
