
import Button from './components/ui/Button.jsx';
import Input from './components/ui/Input.jsx';
import PasswordInput from './components/ui/PasswordInput.jsx';
import Card from './components/ui/Card.jsx';
import Badge from './components/ui/Badge.jsx';
import Logo from './components/branding/Logo.jsx';

function Section({ title, description, children }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-heading text-lg font-semibold text-navy sm:text-xl">
          {title}
        </h2>
        {description && (
          <p className="mt-1 font-body text-sm text-muted">{description}</p>
        )}
      </div>
      <div className="rounded-xl border border-silver bg-white p-4 sm:p-6">
        {children}
      </div>
    </section>
  );
}

function ShowcaseRow({ label, children }) {
  return (
    <div className="space-y-2">
      <p className="font-body text-xs font-medium uppercase tracking-wide text-muted">
        {label}
      </p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  );
}

function LogoDemo({ label, labelClassName = 'text-muted', children }) {
  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex h-16 items-center">{children}</div>
      <span className={`font-body text-xs ${labelClassName}`}>{label}</span>
    </div>
  );
}

export default function App() {
  return (
    <main className="min-h-screen bg-page">
      <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:space-y-12 sm:px-6 sm:py-12 lg:px-8">
        <header className="space-y-2">
          <h1 className="font-heading text-2xl font-bold text-navy sm:text-3xl">
            Ọja IQ — Component Showcase
          </h1>
          <p className="font-body text-sm text-muted">
            Temporary Stage 1C showcase of the approved design system and
            reusable UI components.
          </p>
        </header>

        {/* Section 1 — Logo */}
        <Section
          title="Logo"
          description="Full and mark variants across the supported surfaces, at sm, md, and lg sizes."
        >
          <div className="space-y-6">
            <ShowcaseRow label="Light surface — full">
              <LogoDemo label="sm">
                <Logo variant="full" surface="light" size="sm" />
              </LogoDemo>
              <LogoDemo label="md">
                <Logo variant="full" surface="light" size="md" />
              </LogoDemo>
              <LogoDemo label="lg">
                <Logo variant="full" surface="light" size="lg" />
              </LogoDemo>
            </ShowcaseRow>

            <ShowcaseRow label="Light surface — mark">
              <LogoDemo label="sm">
                <Logo variant="mark" surface="light" size="sm" />
              </LogoDemo>
              <LogoDemo label="md">
                <Logo variant="mark" surface="light" size="md" />
              </LogoDemo>
              <LogoDemo label="lg">
                <Logo variant="mark" surface="light" size="lg" />
              </LogoDemo>
            </ShowcaseRow>

            <div className="space-y-2">
              <p className="font-body text-xs font-medium uppercase tracking-wide text-muted">
                Dark surface
              </p>
              <div className="rounded-xl bg-navy p-6">
                <div className="flex flex-wrap items-center gap-6">
                  <LogoDemo label="full · md" labelClassName="text-silver">
                    <Logo variant="full" surface="dark" size="md" />
                  </LogoDemo>
                  <LogoDemo label="mark · md" labelClassName="text-silver">
                    <Logo variant="mark" surface="dark" size="md" />
                  </LogoDemo>
                </div>
              </div>
            </div>

            <ShowcaseRow label="Mono surface — full and mark">
              <LogoDemo label="full · md">
                <Logo variant="full" surface="mono" size="md" />
              </LogoDemo>
              <LogoDemo label="mark · md">
                <Logo variant="mark" surface="mono" size="md" />
              </LogoDemo>
            </ShowcaseRow>

            <div className="space-y-2">
              <p className="font-body text-xs font-medium uppercase tracking-wide text-muted">
                Mono-white surface
              </p>
              <div className="space-y-4 rounded-xl bg-navy p-6">
                <div className="flex flex-wrap items-center gap-6">
                  <LogoDemo label="full · md" labelClassName="text-silver">
                    <Logo variant="full" surface="mono-white" size="md" />
                  </LogoDemo>
                  <LogoDemo
                    label="mark · md (fallback — shown on white)"
                    labelClassName="text-silver"
                  >
                    <div className="inline-flex items-center rounded-lg bg-white p-2">
                      <Logo variant="mark" surface="mono-white" size="md" />
                    </div>
                  </LogoDemo>
                </div>
                <p className="max-w-xl font-body text-xs text-silver/80">
                  Note: the supplied asset set does not include a dedicated
                  white-only symbol. <code>variant="mark"</code> with{' '}
                  <code>surface="mono-white"</code> falls back to{' '}
                  <code>symbol-light.svg</code>, which is why it is shown here
                  on a white background. Use <code>variant="full"</code> for a
                  reliable mono-white logo, or add a dedicated white-only
                  symbol asset later.
                </p>
              </div>
            </div>
          </div>
        </Section>

        {/* Section 2 — Button */}
        <Section
          title="Button"
          description="Variants, sizes, and disabled state. Labels render in Poppins."
        >
          <div className="space-y-6">
            <ShowcaseRow label="Variants">
              <Button variant="primary">Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
            </ShowcaseRow>

            <ShowcaseRow label="Sizes">
              <Button variant="primary" size="sm">
                Small
              </Button>
              <Button variant="primary" size="md">
                Medium
              </Button>
              <Button variant="primary" size="lg">
                Large
              </Button>
            </ShowcaseRow>

            <ShowcaseRow label="Disabled">
              <Button variant="primary" disabled>
                Primary disabled
              </Button>
              <Button variant="danger" disabled>
                Danger disabled
              </Button>
            </ShowcaseRow>
          </div>
        </Section>

        {/* Section 3 — Badge */}
        <Section
          title="Badge"
          description="Status labels. Always paired with meaningful text — never colour alone."
        >
          <div className="space-y-6">
            <ShowcaseRow label="Variants">
              <Badge variant="default">New</Badge>
              <Badge variant="success">In stock</Badge>
              <Badge variant="warning">Low stock</Badge>
              <Badge variant="danger">Out of stock</Badge>
              <Badge variant="info">Featured</Badge>
            </ShowcaseRow>

            <ShowcaseRow label="With dot">
              <Badge variant="default" dot>
                New
              </Badge>
              <Badge variant="success" dot>
                In stock
              </Badge>
              <Badge variant="warning" dot>
                Low stock
              </Badge>
              <Badge variant="danger" dot>
                Out of stock
              </Badge>
              <Badge variant="info" dot>
                Featured
              </Badge>
            </ShowcaseRow>
          </div>
        </Section>

        {/* Section 4 — Input */}
        <Section
          title="Input"
          description="Label association, helper text, and error state."
        >
          <div className="grid max-w-sm gap-4">
            <Input
              label="Shop name"
              placeholder="e.g. Ada's Provisions"
              name="shopName"
            />
            <Input
              label="Phone number"
              placeholder="08012345678"
              helperText="Used for customer order confirmations."
              name="phone"
            />
            <Input
              label="Product SKU"
              placeholder="e.g. SKU-0012"
              defaultValue="SKU-0012"
              error="SKU must be unique."
              name="sku"
            />
          </div>
        </Section>

        {/* Section 5 — PasswordInput */}
        <Section
          title="PasswordInput"
          description="Shares Input's field shell. Toggle reveals or hides the value."
        >
          <div className="grid max-w-sm gap-4">
            <PasswordInput
              label="Password"
              placeholder="Enter your password"
              helperText="At least 8 characters."
              name="password"
            />
            <PasswordInput
              label="Confirm password"
              placeholder="Re-enter password"
              defaultValue="abc"
              error="Passwords do not match."
              name="confirmPassword"
            />
          </div>
        </Section>

        {/* Section 6 — Card */}
        <Section
          title="Card"
          description="White container with subtle border and shadow. Padding is supplied by the caller."
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="p-5">
              <p className="font-body text-xs font-medium uppercase tracking-wide text-muted">
                Inventory alert
              </p>
              <h3 className="mt-1 font-heading text-lg font-semibold text-navy">
                Indomie Instant Noodles (70g)
              </h3>
              <p className="mt-2 font-body text-sm text-muted">
                12 units remaining. Reorder point: 30.
              </p>
              <div className="mt-4">
                <Badge variant="warning" dot>
                  Low stock
                </Badge>
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="font-heading text-lg font-semibold text-navy">
                Today's overview
              </h3>
              <dl className="mt-3 space-y-2 font-body text-sm">
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted">Sales</dt>
                  <dd className="font-heading text-base font-semibold text-navy">
                    ₦142,500
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-4">
                  <dt className="text-muted">Items sold</dt>
                  <dd className="font-heading text-base font-semibold text-navy">
                    27
                  </dd>
                </div>
              </dl>
              <div className="mt-4">
                <Badge variant="success" dot>
                  Up to date
                </Badge>
              </div>
            </Card>
          </div>
        </Section>

        <Card className="p-5">
          <p className="font-body text-sm text-muted">
            Temporary component showcase — Stage 1C. This page will be replaced
            in Stage 2A when routing and the Login screen are introduced.
          </p>
        </Card>
      </div>
    </main>
  );
}
