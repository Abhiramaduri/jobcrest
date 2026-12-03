import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Briefcase, Compass } from 'lucide-react';
import Button from '../components/common/Button';

export const NotFound = () => {
  return (
    <div className="max-w-lg mx-auto px-4 py-24 text-center space-y-6">
      <div className="w-16 h-16 rounded-2xl bg-wine-tint border border-wine-burgundy/15 text-wine-deep flex items-center justify-center mx-auto shadow-wine-xs">
        <Compass className="w-8 h-8" />
      </div>

      <div className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-widest text-wine-burgundy">
          Error 404
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-extrabold text-wine-deep">
          Page Not Found
        </h1>
        <p className="text-xs sm:text-sm text-ink-muted leading-relaxed">
          The page or opportunity you are looking for may have moved, expired, or does not exist.
        </p>
      </div>

      <div className="flex items-center justify-center gap-3 pt-2">
        <Link to="/">
          <Button variant="primary" size="sm" icon={ArrowLeft}>
            Return to Home
          </Button>
        </Link>
        <Link to="/jobs">
          <Button variant="outline" size="sm" icon={Briefcase}>
            Browse Jobs
          </Button>
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
