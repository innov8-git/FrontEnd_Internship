import { Navigate } from 'react-router-dom';
import { PageLoader } from '@/shared/components/ui';
import { getHomeRoute } from '@/shared/constants';
import { useDocumentTitle } from '@/shared/hooks';
import { useAuth } from '@/shared/hooks/useAuth';
import { CtaBanner } from '../components/CtaBanner';
import { DomainStrip } from '../components/DomainStrip';
import { Faq } from '../components/Faq';
import { FeaturedInternships } from '../components/FeaturedInternships';
import { HeroSection, TrustStrip } from '../components/HeroSection';
import { HowItWorks } from '../components/HowItWorks';

/** Public home page: redirects authenticated users to their role dashboard. */
export function HomePage() {
  const { status, user } = useAuth();
  useDocumentTitle('ALFRE | Real Software Engineering Internships & Career Guidance');

  if (status === 'loading') {
    return <PageLoader fullScreen label="Loading…" />;
  }

  if (status === 'authenticated') {
    return <Navigate to={getHomeRoute(user)} replace />;
  }

  return (
    <div className="bg-white transition-colors duration-200 dark:bg-slate-950">
      <HeroSection />
      <TrustStrip />
      <HowItWorks />
      <FeaturedInternships limit={4} showViewMore={true} />
      <DomainStrip />
      <Faq className="border-t border-slate-200 dark:border-slate-800" />
      <CtaBanner />
    </div>
  );
}

export default HomePage;
