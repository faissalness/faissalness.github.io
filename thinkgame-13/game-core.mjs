export const modes={orbit:{name:'Orbit',hint:'Pick the answer with the highest estimated popularity.',seconds:30},depth:{name:'Depth',hint:'Pick the answer with the lowest estimated popularity.',seconds:40},origin:{name:'Origin',hint:'Choose the earliest event or invention.',seconds:30},horizon:{name:'Horizon',hint:'Choose the most recent event or invention.',seconds:30}};
const p=(q,...choices)=>({q,choices:choices.map(([text,value])=>({text,value}))});
export const popularity=[
p('A snack at the cinema',['Popcorn',100],['Nachos',43],['Chocolate',35],['Pretzel',18],['Apple',7]),
p('An animal on a farm',['Cow',100],['Chicken',84],['Sheep',55],['Goat',34],['Llama',10]),
p('A thing to pack for a picnic',['Sandwich',100],['Water',86],['Fruit',63],['Blanket',45],['Chess set',8]),
p('A common breakfast drink',['Coffee',100],['Tea',74],['Orange juice',58],['Milk',45],['Tomato juice',12]),
p('A color for a bicycle',['Black',100],['Red',74],['Blue',65],['Green',27],['Lavender',9]),
p('A hobby on a rainy day',['Reading',100],['Watching films',87],['Gaming',72],['Baking',34],['Origami',11]),
p('A place to read quietly',['Library',100],['Bedroom',82],['Café',46],['Park',40],['Station',15]),
p('A fruit on a market stall',['Apple',100],['Banana',90],['Orange',70],['Mango',44],['Starfruit',8]),
p('A gift for a birthday',['Flowers',100],['Book',70],['Chocolate',61],['Socks',36],['Compass',9]),
p('A household item with batteries',['Remote control',100],['Clock',78],['Torch',67],['Toy car',26],['Digital scale',16]),
p('Something found at the beach',['Sand',100],['Shell',83],['Sunbed',49],['Seaweed',34],['Kite',15]),
p('A way to travel around a city',['Bus',100],['Car',89],['Metro',66],['Bicycle',58],['Ferry',11]),
p('A place to get a haircut',['Barbershop',100],['Salon',91],['Home',37],['School',10],['Airport',5]),
p('An item in a school bag',['Book',100],['Pencil',91],['Laptop',59],['Lunchbox',57],['Ruler',34]),
p('A sport played with a net',['Tennis',100],['Volleyball',81],['Badminton',47],['Table tennis',36],['Pickleball',20]),
p('An object in a kitchen drawer',['Spoon',100],['Fork',91],['Knife',83],['Peeler',47],['Corkscrew',22]),
p('A sound heard in a city',['Traffic',100],['Footsteps',65],['Sirens',49],['Birdsong',33],['Fountain',11]),
p('A thing you might collect',['Stamps',100],['Coins',78],['Books',68],['Postcards',37],['Keyrings',24]),
p('A familiar landmark',['Eiffel Tower',100],['Big Ben',88],['Colosseum',55],['Taj Mahal',47],['Brandenburg Gate',18]),
p('A food for a party',['Pizza',100],['Chips',85],['Cake',78],['Fruit platter',35],['Olives',22]),
p('Something to do on a train',['Look outside',100],['Listen to a podcast',71],['Read',69],['Sleep',55],['Knit',10]),
p('A profession wearing a uniform',['Police officer',100],['Nurse',79],['Firefighter',73],['Pilot',46],['Lifeguard',24]),
p('A way to stay warm',['Coat',100],['Blanket',88],['Heater',77],['Scarf',52],['Hot water bottle',36]),
p('A type of flower',['Rose',100],['Tulip',78],['Daisy',71],['Sunflower',56],['Orchid',29]),
p('A common pet',['Dog',100],['Cat',96],['Fish',53],['Rabbit',37],['Gecko',9]),
p('Something you find on a desk',['Pen',100],['Computer',85],['Paper',75],['Coffee mug',56],['Paperweight',16]),
p('A topping for toast',['Butter',100],['Jam',86],['Cheese',59],['Avocado',44],['Honey',34]),
p('A mode of transport on water',['Boat',100],['Ferry',82],['Canoe',52],['Kayak',44],['Raft',29])
];
export const chronology=[
p('A first in computing',['World Wide Web proposal',1989],['IBM PC release',1981],['Apple iPhone release',2007],['Linux first announced',1991]),
p('A notable space achievement',['Sputnik 1 launch',1957],['First human on Moon',1969],['Hubble launch',1990],['First ISS module launch',1998]),
p('A famous landmark opening',['Eiffel Tower',1889],['Sydney Opera House',1973],['Empire State Building',1931],['Golden Gate Bridge',1937]),
p('An important publication',['A Christmas Carol',1843],['Moby-Dick',1851],['Pride and Prejudice',1813],['Dracula',1897]),
p('An invention introduced to consumers',['Compact disc',1982],['Sony Walkman',1979],['Nintendo Game Boy',1989],['First Apple iPod',2001]),
p('An international organization founded',['United Nations',1945],['World Health Organization',1948],['World Trade Organization',1995],['African Union',2002]),
p('A modern Summer Olympics host (first host year)',['Athens',1896],['Tokyo',1964],['Mexico City',1968],['Seoul',1988]),
p('A technological milestone',['First powered Wright flight',1903],['First transistor demonstration',1947],['First GPS satellite launch',1978],['Web publicly announced to the internet',1991]),
p('A programming language release',['Python',1991],['Java',1995],['C',1972],['Go',2009]),
p('A famous explorer or voyage',['First successful circumnavigation completed',1522],['Cook reaches eastern Australia',1770],['Amundsen reaches South Pole',1911],['Apollo 11 Moon landing',1969]),
p('A scientist birth year (Gregorian)',['Marie Curie',1867],['Isaac Newton',1643],['Albert Einstein',1879],['Charles Darwin',1809]),
p('A transport milestone',['London Underground opens',1863],['Panama Canal opens',1914],['Channel Tunnel opens',1994],['Concorde enters service',1976]),
p('An international agreement',['Universal Declaration of Human Rights',1948],['Paris Agreement',2015],['Montreal Protocol',1987],['Geneva Conventions of 1949',1949]),
p('A modern art movement milestone',['First Impressionist exhibition',1874],['Bauhaus founded',1919],['Surrealist Manifesto',1924],['First Dada Cabaret Voltaire',1916]),
p('A sports organization founded',['FIFA',1904],['International Olympic Committee',1894],['UEFA',1954],['NBA',1946]),
p('A literary work first published',['Frankenstein',1818],['The Hobbit',1937],['Nineteen Eighty-Four',1949],['Jane Eyre',1847]),
p('A major engineering structure opens',['Suez Canal',1869],['Brooklyn Bridge',1883],['Hoover Dam dedication',1935],['Burj Khalifa',2010]),
p('A video game release',['Tetris',1984],['Doom',1993],['Minecraft official release',2011],['Pac-Man',1980]),
p('An observatory mission launches',['Kepler',2009],['James Webb',2021],['Gaia',2013],['Hipparcos',1989]),
p('A communications technology begins',['First commercial GSM service',1991],['KDKA begins broadcasting',1920],['First Telstar satellite launch',1962],['First transatlantic telephone cable',1956]),
p('A national independence year',['India',1947],['Ghana',1957],['Kenya',1963],['South Sudan',2011])
];
export function seeded(seed){let n=2166136261;for(const c of String(seed))n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
export function shuffle(items,rng){const list=[...items];for(let i=list.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[list[i],list[j]]=[list[j],list[i]]}return list}
export function questionSet(date,mode){if(!modes[mode])throw Error('Unknown mode');const rng=seeded(date+':'+mode),pool=mode==='orbit'||mode==='depth'?popularity:chronology;return shuffle(pool,rng).slice(0,7).map(q=>({...q,choices:shuffle(q.choices,rng)}))}
export function scoreChoice(question,choice,mode){const sorted=[...question.choices].sort((a,b)=>['orbit','horizon'].includes(mode)?b.value-a.value:a.value-b.value);const rank=sorted.indexOf(choice);return rank<0?0:Math.round(100*(sorted.length-1-rank)/(sorted.length-1))}
