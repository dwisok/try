import DualRail from '@/components/landing/DualRail';
import FinalCta from '@/components/landing/FinalCta';
import Footer from '@/components/landing/Footer';
import Hero from '@/components/landing/Hero';
import Nav from '@/components/landing/Nav';
import Particles from '@/components/landing/Particles';
import Protocol from '@/components/landing/Protocol';
import Rails from '@/components/landing/Rails';
import Ranks from '@/components/landing/Ranks';
import RiskEngine from '@/components/landing/RiskEngine';
import Simulator from '@/components/landing/Simulator';
import Stack from '@/components/landing/Stack';
import Ticker from '@/components/landing/Ticker';
import TokenSection from '@/components/landing/TokenSection';
import { LangProvider } from '@/lib/useLang';
import { SimProvider } from '@/lib/useSimulator';

export default function Home() {
  return (
    <LangProvider>
      <SimProvider>
        <div id="grid-bg" />
        <Particles />
        <Rails />
        <Nav />
        <main id="top">
          <Hero />
          <Ticker />
          <Protocol />
          <DualRail />
          <Stack />
          <Simulator />
          <RiskEngine />
          <Ranks />
          <TokenSection />
          <FinalCta />
          <Footer />
        </main>
      </SimProvider>
    </LangProvider>
  );
}
