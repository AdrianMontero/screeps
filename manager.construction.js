// Auto-construccion basica (punto 5): coloca contenedores junto a las fuentes,
// extensiones alrededor del spawn, torres segun el RCL y carreteras hacia las
// fuentes y el controlador. Coloca pocas obras a la vez para no saturar ni gastar
// CPU. Se puede desactivar cada parte con el objeto BUILD de abajo.

var BUILD = {
    containers: true,
    extensions: true,
    towers: true,
    roads: true
};

var constructionManager = {

    run: function(room){
        if(!room.controller || !room.controller.my){ return; }
        var spawn = room.find(FIND_MY_SPAWNS)[0];
        if(!spawn){ return; }

        // No acumular demasiadas obras a la vez (deja que se terminen)
        if(room.find(FIND_MY_CONSTRUCTION_SITES).length >= 5){ return; }

        if(BUILD.containers){ this.sourceContainers(room, spawn); }
        if(BUILD.towers){     this.towers(room, spawn); }
        if(BUILD.extensions){ this.extensions(room, spawn); }
        if(BUILD.roads){      this.roads(room, spawn); }
    },

    // Cuenta estructuras de un tipo (ya construidas + en obra)
    countType: function(room, type){
        var scope = (type === STRUCTURE_CONTAINER || type === STRUCTURE_ROAD)
            ? FIND_STRUCTURES : FIND_MY_STRUCTURES;
        var built = room.find(scope, {filter: {structureType: type}}).length;
        var sites = room.find(FIND_MY_CONSTRUCTION_SITES, {filter: {structureType: type}}).length;
        return built + sites;
    },

    // ¿Casilla valida para construir? (allowRoad = permitir que ya haya una carretera)
    isFree: function(room, x, y, allowRoad){
        if(x < 1 || x > 48 || y < 1 || y > 48){ return false; }
        if(room.getTerrain().get(x, y) === TERRAIN_MASK_WALL){ return false; }
        if(room.lookForAt(LOOK_SOURCES, x, y).length){ return false; }
        var structs = room.lookForAt(LOOK_STRUCTURES, x, y);
        for(var i = 0; i < structs.length; i++){
            if(!(allowRoad && structs[i].structureType === STRUCTURE_ROAD)){ return false; }
        }
        if(room.lookForAt(LOOK_CONSTRUCTION_SITES, x, y).length){ return false; }
        return true;
    },

    // Un contenedor pegado a cada fuente, en la casilla libre mas cercana al spawn
    sourceContainers: function(room, spawn){
        var sources = room.find(FIND_SOURCES);
        for(var i = 0; i < sources.length; i++){
            var src = sources[i];
            var already =
                src.pos.findInRange(FIND_STRUCTURES, 1, {
                    filter: s => s.structureType === STRUCTURE_CONTAINER
                }).length +
                src.pos.findInRange(FIND_CONSTRUCTION_SITES, 1, {
                    filter: s => s.structureType === STRUCTURE_CONTAINER
                }).length;
            if(already){ continue; }

            var best = null, bestRange = Infinity;
            for(var dx = -1; dx <= 1; dx++){
                for(var dy = -1; dy <= 1; dy++){
                    if(dx === 0 && dy === 0){ continue; }
                    var x = src.pos.x + dx, y = src.pos.y + dy;
                    if(!this.isFree(room, x, y, false)){ continue; }
                    var range = spawn.pos.getRangeTo(x, y);
                    if(range < bestRange){ bestRange = range; best = {x: x, y: y}; }
                }
            }
            if(best){ room.createConstructionSite(best.x, best.y, STRUCTURE_CONTAINER); }
        }
    },

    // Torre(s) segun el nivel del controlador, cerca del spawn
    towers: function(room, spawn){
        var max = CONTROLLER_STRUCTURES[STRUCTURE_TOWER][room.controller.level];
        if(this.countType(room, STRUCTURE_TOWER) >= max){ return; }
        var spot = this.findBuildSpot(room, spawn.pos, 2, 5, false, false);
        if(spot){ room.createConstructionSite(spot.x, spot.y, STRUCTURE_TOWER); }
    },

    // Una extension nueva por ejecucion, en patron de ajedrez para dejar pasillos
    extensions: function(room, spawn){
        var max = CONTROLLER_STRUCTURES[STRUCTURE_EXTENSION][room.controller.level];
        if(this.countType(room, STRUCTURE_EXTENSION) >= max){ return; }
        var spot = this.findBuildSpot(room, spawn.pos, 2, 6, true, false);
        if(spot){ room.createConstructionSite(spot.x, spot.y, STRUCTURE_EXTENSION); }
    },

    // Busca una casilla libre recorriendo anillos crecientes alrededor de 'center'.
    // checker = solo casillas con (x+y) par -> deja pasillos para moverse.
    findBuildSpot: function(room, center, minR, maxR, checker, allowRoad){
        for(var r = minR; r <= maxR; r++){
            for(var dx = -r; dx <= r; dx++){
                for(var dy = -r; dy <= r; dy++){
                    if(Math.max(Math.abs(dx), Math.abs(dy)) !== r){ continue; }
                    var x = center.x + dx, y = center.y + dy;
                    if(checker && ((x + y) % 2 !== 0)){ continue; }
                    if(!this.isFree(room, x, y, allowRoad)){ continue; }
                    return {x: x, y: y};
                }
            }
        }
        return null;
    },

    // Una carretera por ejecucion: spawn <-> fuentes y spawn <-> controlador
    roads: function(room, spawn){
        if(room.controller.level < 3){ return; }   // carreteras cuando la economia ya rueda
        var targets = room.find(FIND_SOURCES);
        targets.push(room.controller);
        for(var i = 0; i < targets.length; i++){
            var path = spawn.pos.findPathTo(targets[i].pos, {
                ignoreCreeps: true, swampCost: 2, range: 1
            });
            for(var j = 0; j < path.length; j++){
                var step = path[j];
                var hasRoad = room.lookForAt(LOOK_STRUCTURES, step.x, step.y)
                    .some(t => t.structureType === STRUCTURE_ROAD);
                if(!hasRoad && this.isFree(room, step.x, step.y, true)){
                    if(room.createConstructionSite(step.x, step.y, STRUCTURE_ROAD) === OK){ return; }
                }
            }
        }
    }
};

module.exports = constructionManager;
