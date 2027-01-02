import type { Metadata } from "next"
import { Navbar, Hero, Showcase, Features, MoreFeatures, Assistants, HowItWorks, FAQ, CTA, Footer } from "@/components/landing"
import { LandingMotion } from '@/components/landing/LandingMotion'
import { landingJsonLd, serializeJsonLd } from "@/lib/seo/jsonld"

export const metadata: Metadata = { alternates: { canonical: "/" } }

export default function LandingPage() {
  return (
    <LandingMotion>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(landingJsonLd()) }} />
      <Navbar />
      <Hero />
      <Showcase />
      <Features />
      <MoreFeatures />
      <Assistants />
      <HowItWorks />
      <FAQ />
      <CTA />
      <Footer />
    </LandingMotion>
  )
}
