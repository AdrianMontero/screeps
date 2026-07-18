//crear torre
//Game.spawns['Spawn1'].room.createConstructionSite( 23, 22, STRUCTURE_TOWER );

var roleHarvester = require('role.harvester');
var roleUpgrader = require('role.upgrader');
var roleBuilder = require('role.builder');
var roleRepairer = require('role.repairer');

module.exports.loop = function () {
    //Defensa

    //Torres: buscamos todas las torres propias en cada sala
    for(var roomName in Game.rooms) {
        var towers = Game.rooms[roomName].find(FIND_MY_STRUCTURES, {
            filter: (structure) => structure.structureType == STRUCTURE_TOWER
        });

        for(var i = 0; i < towers.length; i++) {
            var tower = towers[i];

            //Prioridad: atacar al creep hostil mas cercano
            var closestHostile = tower.pos.findClosestByRange(FIND_HOSTILE_CREEPS);
            if(closestHostile) {
                tower.attack(closestHostile);
            }
            else {
                //Si no hay enemigos, reparar la estructura dañada mas cercana
                var closestDamagedStructure = tower.pos.findClosestByRange(FIND_STRUCTURES, {
                    filter: (structure) => structure.hits < structure.hitsMax
                });
                if(closestDamagedStructure) {
                    tower.repair(closestDamagedStructure);
                }
            }
        }
    }


    //Gestion de creeps

    //Borrar creeps muertos
    for(var name in Memory.creeps) {
        if(!Game.creeps[name]) {
            delete Memory.creeps[name];
            console.log('Clearing non-existing creep memory:', name);
        }
    }



    //Recuento de creeps de cada tipo
    var harvesters = _.filter(Game.creeps, (creep) => creep.memory.role == 'harvester');
    console.log('Harvesters: ' + harvesters.length);

    var upgrader = _.filter(Game.creeps, (creep) => creep.memory.role == 'upgrader');
    console.log('Upgraders: ' + upgrader.length);

    var builder = _.filter(Game.creeps, (creep) => creep.memory.role == 'builder');
    console.log('Builders: ' + builder.length);

    var repairer = _.filter(Game.creeps, (creep) => creep.memory.role == 'repairer');
    console.log('Repairers: ' + repairer.length);

    //Mostramos la energia de la sala.
    for(var name in Game.rooms) {
        console.log('Room "'+name+'" has '+Game.rooms[name].energyAvailable+' energy');
    }



    //Revivimos a los creeps muertos hasta un minimo.
    //Nota: un spawn solo puede crear un creep por tick, por eso usamos else if
    //segun prioridad. spawnCreep necesita un nombre unico (usamos Game.time).
    if(harvesters.length < 2) {
        var newName = 'Harvester' + Game.time;
        if(Game.spawns['Spawn1'].spawnCreep([WORK,CARRY,CARRY,MOVE,MOVE], newName, {memory: {role: 'harvester'}}) == OK) {
            console.log('Spawning new harvester: ' + newName);
        }
    }
    else if(upgrader.length < 3) {
        var newName = 'Upgrader' + Game.time;
        if(Game.spawns['Spawn1'].spawnCreep([WORK,CARRY,MOVE,MOVE], newName, {memory: {role: 'upgrader'}}) == OK) {
            console.log('Spawning new upgrader: ' + newName);
        }
    }
    else if(builder.length < 1) {
        var newName = 'Builder' + Game.time;
        if(Game.spawns['Spawn1'].spawnCreep([WORK,CARRY,CARRY,MOVE], newName, {memory: {role: 'builder'}}) == OK) {
            console.log('Spawning new builder: ' + newName);
        }
    }
    else if(repairer.length < 1) {
        var newName = 'Repairer' + Game.time;
        if(Game.spawns['Spawn1'].spawnCreep([WORK,WORK,CARRY,CARRY,MOVE], newName, {memory: {role: 'repairer'}}) == OK) {
            console.log('Spawning new repairer: ' + newName);
        }
    }

    //Activamos los roles
    for(var name in Game.creeps) {
        var creep = Game.creeps[name];
        if(creep.memory.role == 'harvester') {
            roleHarvester.run(creep);
        }
        if(creep.memory.role == 'upgrader') {
            roleUpgrader.run(creep);
        }
        if(creep.memory.role == 'builder') {
            roleBuilder.run(creep);
        }
        if(creep.memory.role == 'repairer') {
            roleRepairer.run(creep);
        }
    }
}
