
import { useNavigate } from 'react-router-dom';
import {
  Boxes,
  ShoppingCart,
  ShoppingBag,
  Bot,
  Settings,
} from 'lucide-react';

import Card from '../components/ui/Card.jsx';
import Button from '../components/ui/Button.jsx';
import AppLayout from '../components/layout/AppLayout.jsx';

const MODULES = {
  inventory: {
    title: 'Inventory',
    description:
      'Monitor stock levels, track stock movements and manage inventory adjustments.',
    icon: Boxes,
  },
  sales: {
    title: 'Sales',
    description:
      'Record sales, review transactions and monitor your sales activity.',
    icon: ShoppingCart,
  },
  purchases: {
    title: 'Purchases',
    description:
      'Manage supplier purchases and track incoming stock.',
    icon: ShoppingBag,
  },
  assistant: {
    title: 'Shop Assistant',
    description:
      'Get AI-powered insights and answers using your business data.',
    icon: Bot,
  },
  settings: {
    title: 'Settings',
    description:
      'Manage your business profile and application preferences.',
    icon: Settings,
  },
};

export default function ModulePlaceholder({ module }) {
  const navigate = useNavigate();
  const config = MODULES[module];

  if (!config) return null;

  const Icon = config.icon;

  return (
    <AppLayout>
      <div className="mx-auto max-w-7xl space-y-6">
        <div>
          <p className="font-body text-xs font-semibold uppercase tracking-wider text-brand">
            Workspace
          </p>

          <h1 className="mt-2 font-heading text-2xl font-bold text-navy dark:text-white sm:text-3xl">
            {config.title}
          </h1>

          <p className="mt-2 font-body text-sm text-slate-500 dark:text-slate-400">
            {config.description}
          </p>
        </div>

        <Card className="border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-12">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand/10 text-brand">
            <Icon size={30} />
          </div>

          <h2 className="mt-6 font-heading text-xl font-bold text-navy dark:text-white">
            {config.title} workspace
          </h2>

          <p className="mx-auto mt-3 max-w-md font-body text-sm leading-6 text-slate-500 dark:text-slate-400">
            The workspace interface is currently being developed.
            This section will provide the tools needed to manage your business.
          </p>

          <div className="mt-6 inline-flex rounded-full border border-warning/30 bg-warning/10 px-3 py-1.5 font-body text-xs font-medium text-warning">
            Module under development
          </div>

          <div className="mt-7">
            <Button
              variant="secondary"
              onClick={() => navigate('/dashboard')}
            >
              Back to dashboard
            </Button>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
