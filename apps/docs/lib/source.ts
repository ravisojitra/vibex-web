import { docs } from '../.source/server';
import { loader } from 'fumadocs-core/source';
import { createElement } from 'react';
import {
  Book,
  Play,
  Download,
  MessageSquare,
  Code,
  Eye,
  Terminal,
  Database,
  Plug,
  Sparkles,
  Blocks,
  Bot,
  Wrench,
  UserCheck,
  Container,
  Settings,
  Heart,
  Bug,
  BookOpen,
} from 'lucide-react';

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Book,
  Play,
  Download,
  MessageSquare,
  Code,
  Eye,
  Terminal,
  Database,
  Plug,
  Sparkles,
  Blocks,
  Bot,
  Wrench,
  UserCheck,
  Container,
  Settings,
  Heart,
  Bug,
  BookOpen,
};

export const source = loader({
  baseUrl: '/docs',
  source: docs.toFumadocsSource(),
  icon(icon) {
    if (!icon) return undefined;
    const IconComponent = iconMap[icon];
    if (!IconComponent) return undefined;
    return createElement(IconComponent, { className: 'size-4' });
  },
});