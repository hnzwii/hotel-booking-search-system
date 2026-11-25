ALTER TABLE room_types
ADD COLUMN IF NOT EXISTS description TEXT,
ADD COLUMN IF NOT EXISTS size_m2 INTEGER CHECK (size_m2 > 0),
ADD COLUMN IF NOT EXISTS bed_type VARCHAR(100),
ADD COLUMN IF NOT EXISTS view_type VARCHAR(100),
ADD COLUMN IF NOT EXISTS amenities TEXT[] NOT NULL DEFAULT '{}',
ADD COLUMN IF NOT EXISTS photos TEXT[] NOT NULL DEFAULT '{}';

UPDATE room_types
SET
    description = 'A comfortable and modern room ideal for short stays and business trips.',
    size_m2 = 19,
    bed_type = '2 single beds',
    view_type = 'City view',
    amenities = ARRAY[
        'Free Wi-Fi',
        'Air conditioning',
        'Private bathroom',
        'Flat-screen TV',
        'Soundproofing',
        'Hairdryer'
    ],
    photos = ARRAY[
        '/rooms/standard-1.jpg',
        '/rooms/standard-2.jpg',
        '/rooms/standard-3.jpg'
    ]
WHERE type_code = 'STD';

UPDATE room_types
SET
    description = 'A spacious deluxe room with elegant furniture and premium comfort.',
    size_m2 = 32,
    bed_type = '1 king-size bed',
    view_type = 'Mountain view',
    amenities = ARRAY[
        'Free Wi-Fi',
        'Air conditioning',
        'Private bathroom',
        'Flat-screen TV',
        'Minibar',
        'Coffee machine',
        'Soundproofing',
        'Hairdryer'
    ],
    photos = ARRAY[
        '/rooms/deluxe-1.jpg',
        '/rooms/deluxe-2.jpg',
        '/rooms/deluxe-3.jpg'
    ]
WHERE type_code = 'DLX';

UPDATE room_types
SET
    description = 'A luxury suite with a separate living area and premium facilities.',
    size_m2 = 55,
    bed_type = '1 king-size bed and 1 sofa bed',
    view_type = 'Panoramic city view',
    amenities = ARRAY[
        'Free Wi-Fi',
        'Air conditioning',
        'Private bathroom',
        'Bathtub',
        'Smart TV',
        'Living room',
        'Minibar',
        'Coffee machine',
        'Soundproofing',
        'Hairdryer'
    ],
    photos = ARRAY[
        '/rooms/suite-1.jpg',
        '/rooms/suite-2.jpg',
        '/rooms/suite-3.jpg'
    ]
WHERE type_code = 'STE';
