/**
 * Cities on the world map of Home. None is in a playable country, so no line here answers a question.
 * When a country becomes playable, take its cities out.
 */
export type City = { name: string; country: string; continent: string; lat: number; lon: number; line: string };

const LIST: [string, string, string, number, number, string][] = [
  ['Kathmandu', 'Nepal', 'Asia', 27.72, 85.32, 'Painted eyes look out from the great stupa, in all four directions.'],
  ['Thimphu', 'Bhutan', 'Asia', 27.47, 89.64, 'A capital without traffic lights. At the main crossing, a policeman waves you through.'],
  ['Bangkok', 'Thailand', 'Asia', 13.76, 100.5, 'Its full name has 168 letters. Most people here just say Krung Thep.'],
  ['Hoi An', 'Vietnam', 'Asia', 15.88, 108.34, 'When evening comes, silk lanterns light the whole old town.'],
  ['Xi’an', 'China', 'Asia', 34.34, 108.94, 'Thousands of clay soldiers have guarded an emperor here for more than two thousand years.'],
  ['Seoul', 'South Korea', 'Asia', 37.57, 126.98, 'Royal palaces stand between the glass towers, and a stream runs through the middle.'],
  ['Samarkand', 'Uzbekistan', 'Asia', 39.65, 66.96, 'Blue domes, where the camel trains of the Silk Road once stopped to rest.'],
  ['Istanbul', 'Turkey', 'Europe', 41.01, 28.98, 'Have breakfast in Europe, then take the ferry to Asia for lunch.'],
  ['Petra', 'Jordan', 'Asia', 30.33, 35.44, 'You walk through a narrow gorge, and a city carved in pink rock opens in front of you.'],
  ['Singapore', 'Singapore', 'Asia', 1.35, 103.82, 'There is a waterfall inside the airport, seven floors high.'],
  ['Luang Prabang', 'Laos', 'Asia', 19.89, 102.14, 'At dawn, monks in orange walk the quiet streets to collect rice.'],
  ['Galle', 'Sri Lanka', 'Asia', 6.03, 80.22, 'A whole small town lives inside the walls of an old sea fort.'],
  ['Fez', 'Morocco', 'Africa', 34.03, -5, 'Thousands of lanes, too narrow for cars. The deliveries come by donkey.'],
  ['Lalibela', 'Ethiopia', 'Africa', 12.03, 39.04, 'Eleven churches, each cut downwards out of solid rock.'],
  ['Nairobi', 'Kenya', 'Africa', -1.29, 36.82, 'Lions live in a national park at the edge of the city, with towers on the skyline.'],
  ['Cape Town', 'South Africa', 'Africa', -33.92, 18.42, 'The mountain behind it is flat on top. When the cloud comes down, they call it the tablecloth.'],
  ['Timbuktu', 'Mali', 'Africa', 16.77, -3.01, 'For centuries, families here have kept old books safe from the desert.'],
  ['Zanzibar City', 'Tanzania', 'Africa', -6.16, 39.19, 'The doors are carved so richly that people come just to look at them.'],
  ['Athens', 'Greece', 'Europe', 37.98, 23.73, 'The Parthenon has looked down on it for more than 2,400 years.'],
  ['Paris', 'France', 'Europe', 48.86, 2.35, 'The Eiffel Tower was only meant to stand for twenty years.'],
  ['Barcelona', 'Spain', 'Europe', 41.39, 2.17, 'Gaudí’s great church was begun in 1882. He knew he would never see it finished.'],
  ['Lisbon', 'Portugal', 'Europe', 38.72, -9.14, 'Little yellow trams climb hills that would tire a goat.'],
  ['Edinburgh', 'Scotland', 'Europe', 55.95, -3.19, 'Its castle sits on top of a dead volcano.'],
  ['Reykjavik', 'Iceland', 'Europe', 64.15, -21.94, 'The houses are kept warm with hot water from under the ground.'],
  ['Prague', 'Czechia', 'Europe', 50.09, 14.42, 'The clock on the old town hall has been telling the time since 1410.'],
  ['Amsterdam', 'Netherlands', 'Europe', 52.37, 4.9, 'The old city stands on millions of wooden poles, pushed deep into the mud.'],
  ['Stockholm', 'Sweden', 'Europe', 59.33, 18.07, 'Fourteen islands, held together by bridges.'],
  ['Dubrovnik', 'Croatia', 'Europe', 42.65, 18.09, 'You can walk all the way around the old town on top of its walls.'],
  ['New York', 'United States', 'North America', 40.71, -74.01, 'Hundreds of languages are spoken here. You can hear a few in one subway carriage.'],
  ['New Orleans', 'United States', 'North America', 29.95, -90.07, 'Jazz was born here, and it still walks down the street.'],
  ['Havana', 'Cuba', 'North America', 23.11, -82.37, 'American cars from the 1950s are still running, held together with skill and patience.'],
  ['Quebec City', 'Canada', 'North America', 46.81, -71.21, 'The old town still has its stone walls, and its gates.'],
  ['Cusco', 'Peru', 'South America', -13.53, -71.97, 'The old Inca capital, so high in the Andes that visitors stop to catch their breath.'],
  ['Buenos Aires', 'Argentina', 'South America', -34.6, -58.38, 'The tango grew up in the poor streets near its port.'],
  ['La Paz', 'Bolivia', 'South America', -16.5, -68.15, 'People ride to work by cable car, high above the traffic.'],
  ['Cartagena', 'Colombia', 'South America', 10.39, -75.51, 'A city with a wall around it, built to keep the pirates out.'],
  ['Valparaiso', 'Chile', 'South America', -33.05, -71.62, 'The hills are so steep that old lifts carry people home.'],
  ['Sydney', 'Australia', 'Oceania', -33.87, 151.21, 'The white sails of its opera house are covered with more than a million tiles.'],
  ['Wellington', 'New Zealand', 'Oceania', -41.29, 174.78, 'No other country has its capital this far south.'],
];

export const CITIES: City[] = LIST.map(([name, country, continent, lat, lon, line]) => ({ name, country, continent, lat, lon, line }));
export const COUNTRIES_ON_MAP = new Set(CITIES.map((c) => c.country)).size;

/** Where a city falls on art/land.svg: Natural Earth projection, 1000 by 436. */
export function spot({ lat, lon }: City) {
  const [p, l] = [(lat * Math.PI) / 180, (lon * Math.PI) / 180];
  const [p2, p4] = [p * p, p ** 4];
  return {
    x: 496.94 + 185.51 * l * (0.8707 - 0.131979 * p2 + p4 * (-0.013791 + p4 * (0.003971 * p2 - 0.001529 * p4))),
    y: 255.16 - 185.06 * p * (1.007226 + p2 * (0.015085 + p4 * (-0.044475 + 0.028874 * p2 - 0.005916 * p4))),
  };
}
