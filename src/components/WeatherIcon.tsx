import {
  Sun,
  CloudSun,
  CloudRain,
  CloudLightning,
  Snowflake,
  CloudFog,
  Wind,
} from 'lucide-react';
import type { WeatherMode } from '../game/weather';

interface WeatherIconProps {
  mode: WeatherMode;
  className?: string;
}

export function WeatherIcon({ mode, className = 'w-3.5 h-3.5 shrink-0' }: WeatherIconProps) {
  switch (mode) {
    case 'auto':
      return <CloudSun className={className} />;
    case 'sunny':
      return <Sun className={className} />;
    case 'rain':
      return <CloudRain className={className} />;
    case 'storm':
      return <CloudLightning className={className} />;
    case 'snow':
      return <Snowflake className={className} />;
    case 'fog':
      return <CloudFog className={className} />;
    case 'sandstorm':
      return <Wind className={className} />;
  }
}
