// Reference data for the matchers: common passwords, a small English + names
// word list, the physical keyboard layout, and the leet substitution map.
//
// None of this is exhaustive — it is a deliberately compact, honest sample.
// Rank matters: the earlier a word sits in a list, the cheaper it is to guess,
// so the lists are ordered most-common first.

// The ~200 most common leaked passwords, roughly in frequency order. An
// attacker tries these first, so matching one here is close to free to guess.
export const COMMON_PASSWORDS = [
  "password", "123456", "123456789", "12345678", "12345", "1234567", "qwerty",
  "abc123", "111111", "1234567890", "123123", "000000", "iloveyou", "1234",
  "1q2w3e4r", "qwertyuiop", "123", "monkey", "dragon", "123321", "654321",
  "666666", "1qaz2wsx", "myspace1", "121212", "homelesspa", "123qwe", "a123456",
  "123abc", "1q2w3e4r5t", "qwe123", "7777777", "qwerty123", "zxcvbnm", "1q2w3e",
  "121314", "football", "baseball", "welcome", "letmein", "admin", "login",
  "princess", "solo", "passw0rd", "starwars", "master", "hello", "freedom",
  "whatever", "qazwsx", "trustno1", "jordan", "harley", "robert", "matthew",
  "daniel", "andrew", "joshua", "michael", "charlie", "superman", "batman",
  "shadow", "sunshine", "michelle", "jennifer", "hunter", "ranger", "buster",
  "thomas", "tigger", "george", "sexy", "love", "asdfgh", "asdfghjkl", "pokemon",
  "cheese", "computer", "ginger", "soccer", "hockey", "killer", "maggie",
  "mustang", "pepper", "jessica", "amanda", "summer", "ashley", "nicole",
  "chelsea", "biteme", "matrix", "secret", "diamond", "123654", "cookie",
  "naruto", "liverpool", "arsenal", "chelsea1", "internet", "service", "google",
  "flower", "orange", "banana", "purple", "ninja", "azerty", "loveme", "samsung",
  "qwertyui", "abcdef", "abcd1234", "test", "guest", "info", "adminadmin",
  "root", "toor", "pass", "password1", "password123", "p@ssw0rd", "changeme",
  "welcome1", "access", "qwerty1", "1password", "default"
];

// Common dictionary words, names and months. Used to spot a dictionary word
// sitting inside a longer password (e.g. the "summer" in "Summer2024!").
export const COMMON_WORDS = [
  // months + seasons
  "january", "february", "march", "april", "may", "june", "july", "august",
  "september", "october", "november", "december", "spring", "summer", "autumn",
  "winter", "fall",
  // days
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
  // frequent English words
  "love", "money", "happy", "secret", "angel", "hello", "world", "home",
  "house", "music", "water", "fire", "light", "dark", "king", "queen",
  "black", "white", "green", "blue", "silver", "gold", "star", "moon",
  "sun", "sky", "tree", "river", "ocean", "mountain", "forest", "dream",
  "heart", "soul", "power", "super", "mega", "ultra", "magic", "ghost",
  "phoenix", "rocket", "thunder", "storm", "flower", "rainbow", "sunshine",
  "shadow", "crystal", "diamond", "pearl", "ruby", "amber", "jade",
  // animals
  "tiger", "lion", "eagle", "wolf", "bear", "shark", "snake", "dragon",
  "dolphin", "whale", "horse", "pony", "puppy", "kitten", "monkey", "panda",
  "panther", "leopard", "cheetah", "falcon", "hawk", "raven", "rabbit",
  "turtle", "spider", "scorpion", "cobra", "python", "lizard", "penguin",
  "elephant", "giraffe", "zebra", "kangaroo", "koala", "otter", "fox",
  "butterfly", "dragonfly", "peacock", "parrot", "owl", "swan", "dove",
  // food
  "apple", "mango", "banana", "orange", "grape", "cherry", "peach", "melon",
  "lemon", "berry", "pineapple", "coconut", "strawberry", "chocolate",
  "vanilla", "caramel", "coffee", "pizza", "burger", "cookie", "candy",
  "sugar", "honey", "butter", "cheese", "bacon", "noodle", "pepper",
  // sports / teams
  "soccer", "football", "cricket", "hockey", "tennis", "rugby", "boxing",
  "baseball", "basketball", "volleyball", "badminton", "swimming", "racing",
  "champion", "winner", "striker", "keeper", "captain", "rookie",
  // nature / places
  "meadow", "valley", "canyon", "desert", "island", "jungle", "garden",
  "blossom", "willow", "maple", "cedar", "lotus", "bamboo",
  "galaxy", "comet", "nebula", "aurora", "eclipse", "meteor", "cosmos",
  "london", "paris", "tokyo", "berlin", "madrid", "rome", "cairo",
  "india", "america", "canada", "brazil", "france", "china", "japan",
  // adjectives / misc
  "happy", "lucky", "sunny", "stormy", "mighty", "brave", "clever", "gentle",
  "silent", "golden", "royal", "noble", "wild", "free", "swift", "bright",
  "crimson", "scarlet", "azure", "violet", "indigo", "emerald", "cobalt",
  "freedom", "justice", "victory", "destiny", "legend", "hero", "warrior",
  "hunter", "ranger", "rider", "raider", "sniper", "soldier", "knight",
  "wizard", "witch", "mage", "vampire", "zombie", "goblin", "titan",
  // names
  "john", "david", "james", "robert", "michael", "william", "richard",
  "joseph", "thomas", "charles", "daniel", "matthew", "andrew", "joshua",
  "mary", "sarah", "emma", "olivia", "sophia", "isabella", "mia", "amelia",
  "jessica", "jennifer", "ashley", "emily", "hannah", "grace", "chloe",
  "raj", "amit", "priya", "arjun", "vijay", "anita", "sunil", "rahul",
  "rohan", "rohit", "sanjay", "deepak", "neha", "pooja", "kiran", "ananya",
  "alex", "chris", "sam", "max", "ryan", "kevin", "jason", "brian",
  "jordan", "tyler", "aaron", "nathan", "justin", "dylan", "lucas",
  // tech-ish
  "admin", "user", "test", "root", "server", "system", "network", "cyber",
  "hacker", "coder", "ninja", "master", "wizard", "pirate", "legend",
  "login", "secure", "access", "secret", "google", "amazon", "oracle"
];

// Physical QWERTY keyboard, used to detect walks like "qwerty" or "asdf".
// Each key maps to its left/right/up/down/diagonal neighbours.
export const QWERTY_ROWS = [
  "`1234567890-=",
  " qwertyuiop[]\\",
  " asdfghjkl;'",
  " zxcvbnm,./"
];

// The number keypad, for walks like "159357" or "7894".
export const KEYPAD_ROWS = [
  "789",
  "456",
  "123",
  " 0 "
];

// Common leet substitutions. A value may offer several plain letters.
export const LEET_MAP = {
  "@": ["a"], "4": ["a"],
  "8": ["b"],
  "(": ["c"], "<": ["c"], "{": ["c"],
  "3": ["e"],
  "6": ["g", "b"],
  "1": ["i", "l"], "!": ["i"], "|": ["i", "l"],
  "0": ["o"],
  "9": ["g", "q"],
  "$": ["s"], "5": ["s"],
  "7": ["t"], "+": ["t"],
  "2": ["z"]
};
