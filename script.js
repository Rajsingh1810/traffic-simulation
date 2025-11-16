document.addEventListener('DOMContentLoaded', function() {
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    
    // Simulation parameters
    let isRunning = false;
    let simulationTime = 0;
    let frameCount = 0;
    
    // Traffic light state
    const trafficLight = {
        x: 600,
        state: 'green',
        timer: 0,
        cycleTime: 8
    };
    
    // Configuration
    const config = {
        spawnRate: 0.3,
        speedLimit: 80,
        safeDistance: 40,
        trafficLightCycle: 8
    };
    
    // Convert km/h to m/s
    function kmhToMs(kmh) {
        return kmh / 3.6;
    }
    
    // Vehicle class
    class Vehicle {
        constructor(lane) {
            this.x = -50;
            this.y = 150 + lane * 50;
            this.lane = lane;
            this.width = 40;
            this.height = 20;
            this.vx = kmhToMs(60);
            this.vy = 0;
            this.maxSpeed = kmhToMs(120);
            this.acceleration = 0;
            this.maxAcceleration = 2;
            this.maxDeceleration = 4;
            this.color = this.getRandomColor();
            this.id = Math.random().toString(36).substr(2, 9);
        }
        
        getRandomColor() {
            const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F'];
            return colors[Math.floor(Math.random() * colors.length)];
        }
        
        perceive(vehicles, trafficLight) {
            let vehicleAhead = null;
            let minDistance = Infinity;
            
            for (let vehicle of vehicles) {
                if (vehicle.lane === this.lane && vehicle.x > this.x) {
                    const distance = vehicle.x - this.x - this.width;
                    if (distance < minDistance && distance > 0) {
                        minDistance = distance;
                        vehicleAhead = vehicle;
                    }
                }
            }
            
            const distanceToLight = trafficLight.x - this.x - this.width;
            
            return {
                vehicleAhead,
                distanceToVehicleAhead: minDistance,
                trafficLight,
                distanceToLight,
                lightState: trafficLight.state
            };
        }
        
        decide(perception) {
            const { vehicleAhead, distanceToVehicleAhead, trafficLight, distanceToLight, lightState } = perception;
            
            let desiredSpeed = kmhToMs(config.speedLimit);
            
            if (this.vx > desiredSpeed) {
                this.acceleration = -this.maxDeceleration * 0.5;
            } else {
                this.acceleration = this.maxAcceleration * 0.5;
            }
            
            if (vehicleAhead && distanceToVehicleAhead < config.safeDistance) {
                const relativeSpeed = this.vx - vehicleAhead.vx;
                const brakeIntensity = Math.max(0, 1 - (distanceToVehicleAhead / config.safeDistance));
                
                this.acceleration = -this.maxDeceleration * brakeIntensity;
                if (relativeSpeed > 0) {
                    this.acceleration -= relativeSpeed * 0.5;
                }
            }
            
            if (distanceToLight > 0 && distanceToLight < 150) {
                if (lightState === 'red' || (lightState === 'yellow' && this.vx > kmhToMs(30))) {
                    const stopDistance = distanceToLight - 10;
                    const currentStopDistance = (this.vx * this.vx) / (2 * this.maxDeceleration);
                    
                    if (currentStopDistance >= stopDistance) {
                        this.acceleration = -this.maxDeceleration;
                    }
                }
            }
            
            if (this.vx >= this.maxSpeed) {
                this.acceleration = Math.min(this.acceleration, 0);
            }
            
            this.acceleration = Math.max(-this.maxDeceleration, 
                                Math.min(this.maxAcceleration, this.acceleration));
        }
        
        act(deltaTime) {
            this.vx += this.acceleration * deltaTime;
            this.vx = Math.max(0, Math.min(this.vx, this.maxSpeed));
            this.x += this.vx * deltaTime;
        }
        
        draw(ctx) {
            ctx.fillStyle = this.color;
            ctx.fillRect(this.x, this.y, this.width, this.height);
            
            ctx.fillStyle = 'rgba(135, 206, 235, 0.7)';
            ctx.fillRect(this.x + 25, this.y + 3, 12, 14);
            
            if (this.vx > 0.1) {
                ctx.fillStyle = '#FFFF99';
                ctx.fillRect(this.x + this.width - 2, this.y + 5, 3, 4);
                ctx.fillRect(this.x + this.width - 2, this.y + 11, 3, 4);
            }
            
            ctx.fillStyle = 'white';
            ctx.font = '10px monospace';
            const speedKmh = Math.round(this.vx * 3.6);
            ctx.fillText(`${speedKmh} km/h`, this.x, this.y - 5);
        }
    }
    
    // Simulation state
    let vehicles = [];
    let lastSpawnTime = 0;
    let animationId = null;
    
    function updateTrafficLight(deltaTime) {
        trafficLight.timer += deltaTime;
        
        if (trafficLight.timer >= config.trafficLightCycle) {
            trafficLight.timer = 0;
            
            if (trafficLight.state === 'green') {
                trafficLight.state = 'yellow';
            } else if (trafficLight.state === 'yellow') {
                trafficLight.state = 'red';
            } else {
                trafficLight.state = 'green';
            }
        }
    }
    
    function drawTrafficLight(ctx) {
        const x = trafficLight.x;
        const y = 50;
        
        ctx.fillStyle = '#34495e';
        ctx.fillRect(x - 5, y, 10, 80);
        
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(x - 15, y, 30, 60);
        
        const colors = {
            green: ['#00FF00', '#333', '#333'],
            yellow: ['#333', '#FFFF00', '#333'],
            red: ['#333', '#333', '#FF0000']
        };
        
        const stateColors = colors[trafficLight.state];
        
        ctx.fillStyle = stateColors[0];
        ctx.beginPath();
        ctx.arc(x, y + 15, 8, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = stateColors[1];
        ctx.beginPath();
        ctx.arc(x, y + 30, 8, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.fillStyle = stateColors[2];
        ctx.beginPath();
        ctx.arc(x, y + 45, 8, 0, Math.PI * 2);
        ctx.fill();
    }
    
    function spawnVehicle() {
        if (Math.random() < config.spawnRate) {
            const lane = Math.floor(Math.random() * 3);
            const vehicle = new Vehicle(lane);
            
            let canSpawn = true;
            for (let v of vehicles) {
                if (v.lane === lane && v.x < 50) {
                    canSpawn = false;
                    break;
                }
            }
            
            if (canSpawn) {
                vehicles.push(vehicle);
            }
        }
    }
    
    let lastTime = 0;
    function simulate(currentTime) {
        if (!isRunning) return;
        
        const deltaTime = (currentTime - lastTime) / 1000;
        lastTime = currentTime;
        
        if (deltaTime > 0 && deltaTime < 0.1) {
            ctx.fillStyle = '#34495e';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            
            ctx.fillStyle = '#2c3e50';
            ctx.fillRect(0, 130, canvas.width, 150);
            
            ctx.strokeStyle = '#f1c40f';
            ctx.lineWidth = 2;
            ctx.setLineDash([20, 10]);
            ctx.beginPath();
            ctx.moveTo(0, 180);
            ctx.lineTo(canvas.width, 180);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(0, 230);
            ctx.lineTo(canvas.width, 230);
            ctx.stroke();
            ctx.setLineDash([]);
            
            updateTrafficLight(deltaTime);
            drawTrafficLight(ctx);
            
            if (frameCount % 30 === 0) {
                spawnVehicle();
            }
            
            vehicles = vehicles.filter(vehicle => {
                const perception = vehicle.perceive(vehicles, trafficLight);
                vehicle.decide(perception);
                vehicle.act(deltaTime);
                return vehicle.x < canvas.width + 100;
            });
            
            vehicles.forEach(vehicle => vehicle.draw(ctx));
            
            simulationTime += deltaTime;
            frameCount++;
            
            document.getElementById('vehicleCount').textContent = vehicles.length;
            document.getElementById('timeDisplay').textContent = simulationTime.toFixed(1);
            const lightStatusEl = document.getElementById('lightStatus');
            lightStatusEl.textContent = trafficLight.state.toUpperCase();
            lightStatusEl.style.color = 
                trafficLight.state === 'green' ? '#00FF00' : 
                trafficLight.state === 'yellow' ? '#FFFF00' : '#FF0000';
        }
        
        animationId = requestAnimationFrame(simulate);
    }
    
    // UI Controls
    document.getElementById('playPause').addEventListener('click', function() {
        isRunning = !isRunning;
        this.textContent = isRunning ? '⏸️ Pause' : '▶️ Play';
        
        if (isRunning) {
            lastTime = performance.now();
            requestAnimationFrame(simulate);
        }
    });
    
    document.getElementById('reset').addEventListener('click', function() {
        isRunning = false;
        vehicles = [];
        simulationTime = 0;
        frameCount = 0;
        trafficLight.state = 'green';
        trafficLight.timer = 0;
        
        document.getElementById('playPause').textContent = '▶️ Play';
        document.getElementById('vehicleCount').textContent = '0';
        document.getElementById('timeDisplay').textContent = '0';
        
        ctx.fillStyle = '#34495e';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(0, 130, canvas.width, 150);
        drawTrafficLight(ctx);
    });
    
    // Parameter controls
    document.getElementById('spawnRate').addEventListener('input', function(e) {
        config.spawnRate = e.target.value / 100;
        document.getElementById('spawnRateValue').textContent = e.target.value + '%';
    });
    
    document.getElementById('speedLimit').addEventListener('input', function(e) {
        config.speedLimit = parseInt(e.target.value);
        document.getElementById('speedLimitValue').textContent = e.target.value + ' km/h';
    });
    
    document.getElementById('safeDistance').addEventListener('input', function(e) {
        config.safeDistance = parseInt(e.target.value);
        document.getElementById('safeDistanceValue').textContent = e.target.value + 'm';
    });
    
    document.getElementById('trafficLightInterval').addEventListener('input', function(e) {
        config.trafficLightCycle = parseInt(e.target.value);
        trafficLight.cycleTime = parseInt(e.target.value);
        document.getElementById('trafficLightIntervalValue').textContent = e.target.value + 's';
    });
    
    // Initial draw
    ctx.fillStyle = '#34495e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#2c3e50';
    ctx.fillRect(0, 130, canvas.width, 150);
    drawTrafficLight(ctx);
});