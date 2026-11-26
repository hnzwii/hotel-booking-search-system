ALTER TABLE room_types
ADD COLUMN IF NOT EXISTS description TEXT,
ADD COLUMN IF NOT EXISTS size_m2 INTEGER CHECK (size_m2 > 0),
ADD COLUMN IF NOT EXISTS bed_type VARCHAR(100),
ADD COLUMN IF NOT EXISTS view_type VARCHAR(100),
ADD COLUMN IF NOT EXISTS amenities TEXT[] NOT NULL DEFAULT '{}',
ADD COLUMN IF NOT EXISTS photos TEXT[] NOT NULL DEFAULT '{}';

UPDATE room_types
SET
    description = 'A spacious and comfortable 35 m² standard room featuring a double bed, warm lighting, elegant furniture and a cozy atmosphere. Ideal for couples, solo travelers and business guests.',
    size_m2 = 35,
    bed_type = '1 double bed',
    view_type = 'Standard window view',
    amenities = ARRAY[
        'Free Wi-Fi',
        'Air conditioning',
        'Private bathroom',
        'Double bed',
        'Bedside lighting',
        'Blackout curtains',
        'Telephone',
        'Wooden flooring',
        'Hairdryer',
        'Daily housekeeping'
    ],
    photos = ARRAY[
        '/rooms/standard.jpg',
        '/rooms/standard_2.jpg',
        '/rooms/standard_3.jpg'
    ]
WHERE type_code = 'STD';

UPDATE room_types
SET
    description = 'An elegant and spacious 65 m² deluxe room featuring a luxurious king-size bed, a comfortable seating area, stylish furniture and large windows overlooking the city skyline. Designed for guests seeking premium comfort and relaxation.',
    size_m2 = 65,
    bed_type = '1 king-size bed',
    view_type = 'City skyline view',
    amenities = ARRAY[
        'Free Wi-Fi',
        'Air conditioning',
        'Private bathroom',
        'King-size bed',
        'Flat-screen TV',
        'Comfortable seating area',
        'Sofa and armchair',
        'Coffee table',
        'Panoramic windows',
        'Tea and coffee facilities',
        'Bedside lighting',
        'Blackout curtains',
        'Hairdryer',
        'Daily housekeeping'
    ],
    photos = ARRAY[
        '/rooms/Deluxe_1.jpg',
        '/rooms/Deluxe_2.jpg',
        '/rooms/Deluxe_3.jpg'
    ]
WHERE type_code = 'DLX';

UPDATE room_types
SET
    description = 'An exclusive 70 m² luxury suite featuring a premium king-size bed, floor-to-ceiling windows and stunning panoramic city views. Its spacious layout, sophisticated interior and premium furnishings provide an exceptional hotel experience.',
    size_m2 = 70,
    bed_type = '1 king-size bed',
    view_type = 'Panoramic city view',
    amenities = ARRAY[
        'Free Wi-Fi',
        'Air conditioning',
        'Private bathroom',
        'Luxury king-size bed',
        'Floor-to-ceiling windows',
        'Panoramic city view',
        'Premium bedding',
        'Modern luxury interior',
        'Bedside tables',
        'Bedside lighting',
        'Blackout curtains',
        'Hairdryer',
        'Daily housekeeping'
    ],
    photos = ARRAY[
        '/rooms/Suite_1.jpg',
        '/rooms/Suite_2.jpg',
        '/rooms/suite_3.jpg'
    ]
WHERE type_code = 'STE';
