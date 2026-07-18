// Planificador de base tipo bunker (punto 8). Genera de forma DETERMINISTA un
// layout compacto de estructuras centrales alrededor del spawn (ancla): los
// edificios van en las casillas de paridad par respecto al ancla y las casillas
// impares quedan libres como pasillos (todo edificio es accesible). Coloca las
// estructuras de una en una respetando el limite por RCL y priorizando las mas
// centrales (almacen y torres cerca del spawn).

var Cache = require('util.cache');

// Estructuras centrales por prioridad (posicion y orden de colocacion) y su cupo
var CENTRAL = [
    {type: STRUCTURE_STORAGE,   max: 1},
    {type: STRUCTURE_TOWER,     max: 6},
    {type: STRUCTURE_SPAWN,     max: 3},   // incluye el spawn inicial (en el ancla)
    {type: STRUCTURE_EXTENSION, max: 60}
];

function memRoom(room){
    Memory.rooms = Memory.rooms || {};
    Memory.rooms[room.name] = Memory.rooms[room.name] || {};
    return Memory.rooms[room.name];
}

function ringTiles(anchor, r){
    var tiles = [];
    for(var dx = -r; dx <= r; dx++){
        for(var dy = -r; dy <= r; dy++){
            if(Math.max(Math.abs(dx), Math.abs(dy)) !== r){ continue; }
            tiles.push({x: anchor.x + dx, y: anchor.y + dy, even: ((dx + dy) % 2 === 0)});
        }
    }
    return tiles;
}

function countType(room, type){
    var scope = (type === STRUCTURE_CONTAINER || type === STRUCTURE_ROAD)
        ? FIND_STRUCTURES : FIND_MY_STRUCTURES;
    return room.find(scope, {filter: {structureType: type}}).length +
           room.find(FIND_MY_CONSTRUCTION_SITES, {filter: {structureType: type}}).length;
}

function isEmpty(room, x, y){
    if(x < 1 || x > 48 || y < 1 || y > 48){ return false; }
    if(room.getTerrain().get(x, y) === TERRAIN_MASK_WALL){ return false; }
    var structs = room.lookForAt(LOOK_STRUCTURES, x, y);
    for(var i = 0; i < structs.length; i++){
        if(structs[i].structureType !== STRUCTURE_ROAD){ return false; }
    }
    if(room.lookForAt(LOOK_CONSTRUCTION_SITES, x, y).length){ return false; }
    if(room.lookForAt(LOOK_SOURCES, x, y).length){ return false; }
    return true;
}

var planManager = {

    // Ancla del bunker (primer spawn, guardada en memoria por si el spawn cae)
    anchor: function(room){
        var mem = memRoom(room);
        if(!mem.anchor){
            var spawn = room.find(FIND_MY_SPAWNS)[0];
            if(spawn){ mem.anchor = {x: spawn.pos.x, y: spawn.pos.y}; }
        }
        return mem.anchor;
    },

    // Layout memoizado por tick: {STRUCTURE_X: [{x,y}...]}
    layout: function(room){
        var self = this;
        return Cache.once('plan_' + room.name, function(){
            var anchor = self.anchor(room);
            if(!anchor){ return null; }
            var terrain = room.getTerrain();
            var quota = {};
            var order = CENTRAL.map(c => { quota[c.type] = c.max; return c.type; });
            var oi = 0;
            var plan = {};

            for(var r = 1; r <= 7 && oi < order.length; r++){
                var ring = ringTiles(anchor, r);
                for(var i = 0; i < ring.length; i++){
                    var t = ring[i];
                    // Paridad ABSOLUTA (x+y): coincide con la colocacion previa de
                    // extensiones, asi los edificios y los pasillos no chocan.
                    if(((t.x + t.y) % 2) !== 0){ continue; }  // casilla impar = pasillo libre
                    if(t.x < 2 || t.x > 47 || t.y < 2 || t.y > 47){ continue; }
                    if(terrain.get(t.x, t.y) === TERRAIN_MASK_WALL){ continue; }
                    if(room.lookForAt(LOOK_SOURCES, t.x, t.y).length){ continue; }
                    while(oi < order.length && quota[order[oi]] === 0){ oi++; }
                    if(oi >= order.length){ break; }
                    var type = order[oi];
                    (plan[type] = plan[type] || []).push({x: t.x, y: t.y});
                    quota[type]--;
                }
            }
            return plan;
        });
    },

    // Coloca la siguiente estructura central que falte y permita el RCL. 1 por ejecucion.
    place: function(room){
        var plan = this.layout(room);
        if(!plan){ return false; }
        var level = room.controller.level;
        for(var k = 0; k < CENTRAL.length; k++){
            var type = CENTRAL[k].type;
            var allowed = (CONTROLLER_STRUCTURES[type] && CONTROLLER_STRUCTURES[type][level]) || 0;
            if(countType(room, type) >= allowed){ continue; }
            var positions = plan[type] || [];
            for(var i = 0; i < positions.length; i++){
                var p = positions[i];
                if(isEmpty(room, p.x, p.y)){
                    if(room.createConstructionSite(p.x, p.y, type) === OK){ return true; }
                }
            }
        }
        return false;
    },

    // Posiciones planificadas de un tipo (usado por defensa para colocar ramparts)
    positionsOf: function(room, type){
        var plan = this.layout(room);
        return (plan && plan[type]) || [];
    }
};

module.exports = planManager;
