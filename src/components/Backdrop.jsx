import { useMemo } from 'react';

// What floats in each sky. "particles" are the twinkles, petals or snow drifting about.
const SCENES = {
  sunny: { celestial: 'sun', clouds: 2, particles: 'sparkle' },
  sunrise: { celestial: 'sunrise', clouds: 2, particles: 'petals' },
  cloudy: { celestial: null, clouds: 5, particles: null },
  snow: { celestial: null, clouds: 2, particles: 'snow' },
  sunset: { celestial: 'sunset', clouds: 2, particles: 'early-stars' },
  night: { celestial: 'moon', clouds: 1, particles: 'stars', galaxy: true },
  gingham: { celestial: null, clouds: 0, particles: 'hearts' },
  strawberry: { celestial: null, clouds: 0, particles: 'hearts' },
  mint: { celestial: null, clouds: 0, particles: 'sparkle' },
};

const PARTICLE_COUNTS = { snow: 30, sparkle: 12, stars: 60, 'early-stars': 16, petals: 12, hearts: 10 };

// A few streaks that cross the night sky, each on its own slow timer
const SHOOTING_STARS = [
  { id: 0, top: '8%', delay: '1s', duration: '11s' },
  { id: 1, top: '22%', delay: '6s', duration: '14s' },
  { id: 2, top: '14%', delay: '10s', duration: '17s' },
];

// Deterministic pseudo random numbers, so particles keep their spots between renders
function seededRandom(index, salt) {
  const raw = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return raw - Math.floor(raw);
}

function buildParticles(kind) {
  const total = PARTICLE_COUNTS[kind] ?? 0;
  return Array.from({ length: total }, (_, index) => ({
    id: index,
    left: seededRandom(index, 1) * 100,
    top: seededRandom(index, 2) * 100,
    size: 0.6 + seededRandom(index, 3) * 0.8,
    delay: -seededRandom(index, 4) * 10,
    duration: 4 + seededRandom(index, 5) * 6,
  }));
}

function buildClouds(total) {
  return Array.from({ length: total }, (_, index) => ({
    id: index,
    top: 5 + index * 12 + seededRandom(index, 6) * 6,
    scale: 0.7 + seededRandom(index, 7) * 0.7,
    duration: 60 + seededRandom(index, 8) * 50,
    delay: -seededRandom(index, 9) * 60,
  }));
}

/** The sky behind everything, the same one the weather app paints. */
export default function Backdrop({ scene }) {
  const config = SCENES[scene] ?? SCENES.sunny;
  const particles = useMemo(() => buildParticles(config.particles), [config.particles]);
  const clouds = useMemo(() => buildClouds(config.clouds), [config.clouds]);

  return (
    <div className="backdrop" aria-hidden="true">
      {config.celestial && <div className={`celestial celestial-${config.celestial}`} />}

      {clouds.map((cloud) => (
        <div
          key={cloud.id}
          className="cloud"
          style={{
            top: `${cloud.top}%`,
            '--cloud-scale': cloud.scale,
            animationDuration: `${cloud.duration}s`,
            animationDelay: `${cloud.delay}s`,
          }}
        />
      ))}

      {config.galaxy && (
        <>
          <div className="milky-way" />
          <div className="planet" />
          {SHOOTING_STARS.map((star) => (
            <span
              key={star.id}
              className="shooting-star"
              style={{ '--star-top': star.top, '--star-delay': star.delay, '--star-duration': star.duration }}
            />
          ))}
        </>
      )}

      {particles.map((particle) => (
        <span
          key={particle.id}
          className={`particle particle-${config.particles}`}
          style={{
            '--left': `${particle.left}%`,
            '--top': `${particle.top * 0.75}%`,
            '--size': particle.size,
            '--delay': `${particle.delay}s`,
            '--duration': `${particle.duration}s`,
          }}
        />
      ))}
    </div>
  );
}
