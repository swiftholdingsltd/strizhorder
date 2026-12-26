import {
  FeatureAiBotIcon,
  FeatureBoltIcon,
  FeatureShieldIcon,
  FeatureTelegramIcon,
  FeatureWhatsAppIcon,
  LaptopHubIllustration,
} from './Icons'

export function BrandPanel() {
  return (
    <section className="hero-panel" aria-label="About likyCoder Personal Hub">
      <div className="hero-copy">
        <h1 className="hero-headline">
          Manage. <span className="hero-headline-accent">Automate.</span> Grow.
        </h1>

        <p className="hero-subtitle">
          Your personal hub for Telegram and WhatsApp with automatic AI replies, smart forwarding and more powerful tools.
        </p>

        <ul className="hero-features">
          <li className="hero-feature-item">
            <span className="hero-feature-badge badge-telegram">
              <FeatureTelegramIcon />
            </span>
            <span className="hero-feature-label">
              Telegram
              <br />
              Integration
            </span>
          </li>
          <li className="hero-feature-item">
            <span className="hero-feature-badge badge-whatsapp">
              <FeatureWhatsAppIcon />
            </span>
            <span className="hero-feature-label">
              WhatsApp
              <br />
              QR Pairing
            </span>
          </li>
          <li className="hero-feature-item">
            <span className="hero-feature-badge badge-ai">
              <FeatureAiBotIcon />
            </span>
            <span className="hero-feature-label">
              AI Assistant
              <br />
              (Automatic)
            </span>
          </li>
          <li className="hero-feature-item">
            <span className="hero-feature-badge badge-forward">
              <FeatureBoltIcon />
            </span>
            <span className="hero-feature-label">
              Smart
              <br />
              Forwarding
            </span>
          </li>
          <li className="hero-feature-item">
            <span className="hero-feature-badge badge-secure">
              <FeatureShieldIcon />
            </span>
            <span className="hero-feature-label">
              Secure &amp;
              <br />
              Private
            </span>
          </li>
        </ul>
      </div>

      <LaptopHubIllustration className="hero-laptop-stage" />
    </section>
  )
}
