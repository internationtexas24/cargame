export interface CarData {
  name: string;
  maxSpeed: number; // MPH
  acceleration: number; // 1-10 scale
  handling: number; // 1-10 scale  
  weight: number; // lbs
  color: string;
}

export const carData: Record<string, CarData> = {
  sportsCar: {
    name: "Sports Car",
    maxSpeed: 180,
    acceleration: 9,
    handling: 8,
    weight: 3200,
    color: "#ff4444"
  },
  
  suv: {
    name: "SUV",
    maxSpeed: 120,
    acceleration: 5,
    handling: 4,
    weight: 5500,
    color: "#2d5a27"
  },
  
  hatchback: {
    name: "Hatchback",
    maxSpeed: 140,
    acceleration: 7,
    handling: 7,
    weight: 2800,
    color: "#4169e1"
  },
  
  truck: {
    name: "Pickup Truck",
    maxSpeed: 110,
    acceleration: 4,
    handling: 3,
    weight: 6000,
    color: "#8b4513"
  },
  
  supercar: {
    name: "Supercar",
    maxSpeed: 220,
    acceleration: 10,
    handling: 9,
    weight: 3000,
    color: "#ffd700"
  },
  
  sedan: {
    name: "Family Sedan",
    maxSpeed: 130,
    acceleration: 6,
    handling: 6,
    weight: 3500,
    color: "#808080"
  }
};
