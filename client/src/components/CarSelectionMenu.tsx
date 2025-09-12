import { useRacing } from "../lib/stores/useRacing";
import { carData } from "../lib/carData";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Button } from "./ui/button";

export default function CarSelectionMenu() {
  const { selectCar, startRace } = useRacing();

  const handleCarSelect = (carType: string) => {
    selectCar(carType);
    startRace();
  };

  return (
    <div className="absolute inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50">
      <div className="bg-gray-900 p-8 rounded-lg max-w-6xl w-full mx-4">
        <h1 className="text-4xl font-bold text-white text-center mb-8">
          Select Your Car
        </h1>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Object.entries(carData).map(([key, car]) => (
            <Card key={key} className="bg-gray-800 border-gray-700 hover:border-blue-500 transition-colors cursor-pointer">
              <CardHeader>
                <CardTitle className="text-white text-xl">{car.name}</CardTitle>
              </CardHeader>
              <CardContent className="text-gray-300">
                <div className="space-y-2 mb-4">
                  <div>Top Speed: {car.maxSpeed} mph</div>
                  <div>Acceleration: {car.acceleration}/10</div>
                  <div>Handling: {car.handling}/10</div>
                  <div>Weight: {car.weight} lbs</div>
                </div>
                
                <Button 
                  onClick={() => handleCarSelect(key)}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Select {car.name}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="text-center mt-8">
          <div className="text-gray-400 text-sm">
            Use WASD or Arrow Keys to drive • SPACE to brake • C to change camera • R to reset
          </div>
        </div>
      </div>
    </div>
  );
}
