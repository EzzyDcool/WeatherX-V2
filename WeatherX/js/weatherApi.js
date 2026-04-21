// weatherApi.js

// Using free Open-Meteo API
const GEOCODING_API = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_API = 'https://api.open-meteo.com/v1/forecast';

async function searchLocation(query) {
  try {
    const res = await fetch(`${GEOCODING_API}?name=${encodeURIComponent(query)}&count=5&language=en&format=json`);
    if(!res.ok) throw new Error('Search failed');
    const data = await res.json();
    return data.results || [];
  } catch (err) {
    console.error(err);
    return [];
  }
}

async function getWeatherData(lat, lon) {
  try {
    // We add sunrise, sunset, uv_index, precip, and wind for exact Google graph imitation
    const url = `${WEATHER_API}?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&hourly=temperature_2m,weather_code,precipitation_probability,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Weather fetching failed');
    return await res.json();
  } catch (error) {
    console.warn("Live fetch failed! Using the sample real-world fallback data provided.");
    return generateStaticMockData();
  }
}

function generateStaticMockData() {
  const cd = new Date();
  const times = [];
  for(let i=0; i<24; i++) {
    const d = new Date(cd); d.setHours(cd.getHours() + i);
    times.push(d.getTime() + (d.getTimezoneOffset() * 60000) > 0 ? d.toISOString() : cd.toISOString()); // basic padding
  }
  
  // Generating exact Atlanta Sample Data
  return {
    "current": {
      "time": cd.toISOString(),
      "temperature_2m": 22.2, // 72F
      "weather_code": 2 // Partly cloudy
    },
    "hourly": {
      "time": times,
      // 72F->22C, 74F->23C, 75F->24C, 76F->24C, 77F->25C, 75F->24C
      "temperature_2m": [22.2, 23.3, 23.9, 24.4, 25, 24.4, 23.9, 22.8, 22.2, 21.1, 20.0, 19.4, 19.4, 19.4, 19.4, 19.4, 19.4, 19.4, 19.4, 19.4, 19.4, 19.4, 19.4, 19.4],
      "weather_code": [2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    },
    "daily": {
      "time": ["2026-04-16", "2026-04-17", "2026-04-18", "2026-04-19", "2026-04-20", "2026-04-21", "2026-04-22"],
      "temperature_2m_max": [25.0, 26.1, 27.8, 28.3, 26.7, 26.1, 25.6], // 77F, 79F, 82F, 83F, 80F, 79F, 78F
      "temperature_2m_min": [18.9, 19.4, 20.6, 21.7, 21.1, 20.0, 20.6],
      "weather_code": [2, 0, 0, 1, 95, 2, 1],
      "sunrise": [cd.toISOString().split('T')[0] + "T06:45:00"],
      "sunset": [cd.toISOString().split('T')[0] + "T19:50:00"],
      "uv_index_max": [3]
    }
  };
}

function getWeatherDetails(code, isNight = false) {
  const codes = {
    0: { icon: isNight ? 'moon' : 'sun', text: 'Clear sky' },
    1: { icon: 'cloud-sun', text: 'Mainly clear' },
    2: { icon: 'cloud', text: 'Partly cloudy' },
    3: { icon: 'cloudy', text: 'Overcast' },
    45: { icon: 'cloud-fog', text: 'Fog' },
    48: { icon: 'cloud-fog', text: 'Rime fog' },
    51: { icon: 'cloud-drizzle', text: 'Light drizzle' },
    53: { icon: 'cloud-drizzle', text: 'Moderate drizzle' },
    55: { icon: 'cloud-drizzle', text: 'Dense drizzle' },
    61: { icon: 'cloud-rain', text: 'Slight rain' },
    63: { icon: 'cloud-rain', text: 'Moderate rain' },
    65: { icon: 'cloud-rain', text: 'Heavy rain' },
    71: { icon: 'cloud-snow', text: 'Slight snow' },
    73: { icon: 'cloud-snow', text: 'Moderate snow' },
    75: { icon: 'cloud-snow', text: 'Heavy snow' },
    77: { icon: 'cloud-snow', text: 'Snow grains' },
    80: { icon: 'cloud-rain', text: 'Slight showers' },
    81: { icon: 'cloud-rain', text: 'Moderate showers' },
    82: { icon: 'cloud-lightning', text: 'Violent showers' },
    85: { icon: 'cloud-snow', text: 'Slight snow showers' },
    86: { icon: 'cloud-snow', text: 'Heavy snow showers' },
    95: { icon: 'cloud-lightning', text: 'Thunderstorm' },
    96: { icon: 'cloud-lightning', text: 'Thunderstorm & hail' },
    99: { icon: 'cloud-lightning', text: 'Heavy thunderstorm' }
  };
  return codes[code] || { icon: 'cloud', text: 'Unknown' };
}

function isNightTime(timeStr) {
  const hr = new Date(timeStr).getHours();
  return hr < 6 || hr > 19;
}
