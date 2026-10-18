-- MOVI — datos iniciales: ciudades, tarifas y flota simulada.
-- Las tarifas son de referencia (ARS, oct-2026): ajustalas por ciudad desde la tabla ride_types.

insert into cities (id, name, province, center_lat, center_lng, radius_km, is_fallback) values
  ('ar-general',    'Argentina',      'Argentina',    -34.6037, -58.3816, 0,  true),
  ('obera',         'Oberá',          'Misiones',     -27.4871, -55.1199, 10, false),
  ('posadas',       'Posadas',        'Misiones',     -27.3671, -55.8961, 15, false),
  ('goya',          'Goya',           'Corrientes',   -29.1440, -59.2626, 10, false),
  ('rafaela',       'Rafaela',        'Santa Fe',     -31.2503, -61.4867, 10, false),
  ('venado-tuerto', 'Venado Tuerto',  'Santa Fe',     -33.7456, -61.9688, 10, false),
  ('villa-maria',   'Villa María',    'Córdoba',      -32.4075, -63.2402, 12, false),
  ('tandil',        'Tandil',         'Buenos Aires', -37.3217, -59.1332, 12, false),
  ('san-rafael',    'San Rafael',     'Mendoza',      -34.6177, -68.3301, 12, false);

insert into ride_types (city_id, id, name, tagline, seats, base_fare, per_km, per_min, min_fare, booking_fee, sort)
select c.id, t.id, t.name, t.tagline, t.seats, t.base_fare, t.per_km, t.per_min, t.min_fare, t.booking_fee, t.sort
from cities c
cross join (values
  ('moto',  'Moto',  'Rápido y económico',        1,  900,  520,  60, 2000, 150, 0),
  ('auto',  'Auto',  'Viajes del día a día',       4, 1800,  950, 120, 3500, 250, 1),
  ('remis', 'Remis', 'Remisería habilitada',       4, 2200, 1100, 140, 4200, 250, 2),
  ('xl',    'XL',    'Hasta 6 personas o equipaje', 6, 2800, 1400, 170, 5500, 300, 3)
) as t(id, name, tagline, seats, base_fare, per_km, per_min, min_fare, booking_fee, sort);

insert into drivers (first_name, last_name, rating, trips_count, ride_type, vehicle_make, vehicle_model, vehicle_color, vehicle_color_hex, plate) values
  ('Facundo', 'Benítez',   4.95, 1820, 'moto',  'Honda',     'Wave 110',    'Roja',      '#C81E1E', 'A123BCD'),
  ('Matías',  'Romero',    4.88,  932, 'moto',  'Motomel',   'Blitz 110',   'Negra',     '#1F2937', 'A456KLM'),
  ('Leandro', 'Sosa',      4.91, 2410, 'moto',  'Yamaha',    'YBR 125',     'Azul',      '#1D4ED8', 'A789PQR'),
  ('Romina',  'Acosta',    4.97, 1204, 'moto',  'Corven',    'Energy 110',  'Blanca',    '#E5E7EB', 'A321STU'),
  ('Juan',    'Fernández', 4.93, 3120, 'auto',  'Toyota',    'Etios',       'Blanco',    '#F3F4F6', 'AE 482 KD'),
  ('Mariela', 'Gómez',     4.98, 2875, 'auto',  'Chevrolet', 'Onix',        'Gris',      '#6B7280', 'AF 109 TR'),
  ('Diego',   'Martínez',  4.86, 1543, 'auto',  'Fiat',      'Cronos',      'Rojo',      '#B91C1C', 'AG 733 LM'),
  ('Sergio',  'López',     4.90, 4012, 'auto',  'Volkswagen','Gol Trend',   'Plata',     '#9CA3AF', 'OPQ 214'),
  ('Gabriela','Díaz',      4.96, 2290, 'auto',  'Peugeot',   '208',         'Azul',      '#1E3A8A', 'AD 557 XN'),
  ('Hernán',  'Ruiz',      4.89, 1777, 'auto',  'Renault',   'Logan',       'Negro',     '#111827', 'AC 906 PB'),
  ('Gustavo', 'Álvarez',   4.94, 5230, 'remis', 'Toyota',    'Corolla',     'Gris',      '#4B5563', 'AE 120 RT'),
  ('Claudia', 'Medina',    4.99, 3988, 'remis', 'Chevrolet', 'Cruze',       'Negro',     '#0F172A', 'AF 845 GH'),
  ('Walter',  'Pereyra',   4.92, 6104, 'remis', 'Peugeot',   '408',         'Blanco',    '#F9FAFB', 'AB 377 JK'),
  ('Néstor',  'Herrera',   4.87, 2654, 'remis', 'Renault',   'Fluence',     'Plata',     '#A1A1AA', 'NMP 552'),
  ('Ramón',   'Aguirre',   4.90, 1432, 'xl',    'Chevrolet', 'Spin',        'Blanca',    '#F3F4F6', 'AE 690 WQ'),
  ('Silvana', 'Castro',    4.95,  988, 'xl',    'Fiat',      'Doblò',       'Gris',      '#71717A', 'AD 214 ZE'),
  ('Marcelo', 'Ojeda',     4.84, 2210, 'xl',    'Citroën',   'Berlingo',    'Roja',      '#991B1B', 'AC 438 YU');
