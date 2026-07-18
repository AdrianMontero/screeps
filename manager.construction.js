// Auto-construccion: contenedores de fuente, contenedor del controlador,
// extensiones, torres, carreteras y links (estos ultimos se activan solos al
// llegar a RCL 5). Coloca pocas obras a la vez para no saturar ni gastar CPU.
// Se puede desactivar cada parte con el objeto BUILD.

var plan = require('manager.plan');

var BUILD = {
    containers: true,
    controllerContainer: true,
    bunker: true,        // estructuras centrales (almacen/torres/spawns/extensiones) via manager.plan
    ramparts: true,      // ramparts sobre el nucleo (punto 7)
    roads: true,
    links: true
};

var constructionManager = {

    run: function(room){
        if(!room.controller || !room.controller.my){ return; }
        var spawn = room.find(FIND_MY_SPAWNS)[0];
        if(!spawn){ return; }

        // No acumular demasiadas obras a la vez (deja que se terminen)
        if(room.find(FIND_MY_CONSTRUCTION_SITES).length >= 5){ return; }

        if(BUILD.containers){          this.sourceContainers(room, spawn); }
        if(BUILD.controllerContainer){ this.controllerContainer(room); }
        if(BUILD.bunker){              plan.place(room); }
        if(BUILD.ramparts){            this.ramparts(room); }
        if(BUILD.links){               this.links(room); }
        if(BUILD.roads){               this.roads(room, spawn); }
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

    // ¿Hay ya una estructura (o su obra) de este tipo a 'range' de pos?
    hasNear: function(room, pos, range, type){
        return pos.findInRange(FIND_STRUCTURES, range, {filter: s => s.structureType === type}).length +
               pos.findInRange(FIND_CONSTRUCTION_SITES, range, {filter: s => s.structureType === type}).length;
    },

    // Un contenedor pegado a cada fuente, en la casilla libre mas cercana al spawn
    sourceContainers: function(room, spawn){
        var sources = room.find(FIND_SOURCES);
        for(var i = 0; i < sources.length; i++){
            var src = sources[i];
            if(this.hasNear(room, src.pos, 1, STRUCTURE_CONTAINER)){ continue; }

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

    // Contenedor pegado al controlador (para los upgraders estaticos, punto 1)
    controllerContainer: function(room){
        var ctrl = room.controller;
        if(this.hasNear(room, ctrl.pos, 2, STRUCTURE_CONTAINER)){ return; }
        if(this.countType(room, STRUCTURE_CONTAINER) >= 5){ return; }   // limite global
        var spot = this.findBuildSpot(room, ctrl.pos, 1, 2, false, false);
        if(spot){ room.createConstructionSite(spot.x, spot.y, STRUCTURE_CONTAINER); }
    },

    // Ramparts sobre las estructuras nucleo (punto 7): protegen spawn, torres,
    // almacen y terminal. Coloca uno por ejecucion.
    ramparts: function(room){
        if(room.controller.level < 3){ return; }
        var cores = room.find(FIND_MY_STRUCTURES, {
            filter: s => s.structureType === STRUCTURE_SPAWN ||
                         s.structureType === STRUCTURE_TOWER ||
                         s.structureType === STRUCTURE_STORAGE ||
                         s.structureType === STRUCTURE_TERMINAL
        });
        for(var i = 0; i < cores.length; i++){
            var pos = cores[i].pos;
            var rampart =
                pos.lookFor(LOOK_STRUCTURES).some(s => s.structureType === STRUCTURE_RAMPART) ||
                pos.lookFor(LOOK_CONSTRUCTION_SITES).some(s => s.structureType === STRUCTURE_RAMPART);
            if(!rampart){
                if(room.createConstructionSite(pos.x, pos.y, STRUCTURE_RAMPART) === OK){ return; }
            }
        }
    },

    // Links (punto 5): se activan solos a partir de RCL 5. Primero el link del
    // controlador (receptor, alimenta a los upgraders); luego un link junto a un
    // contenedor de fuente (emisor del sobrante).
    links: function(room){
        if(room.controller.level < 5){ return; }
        var max = CONTROLLER_STRUCTURES[STRUCTURE_LINK][room.controller.level];
        if(this.countType(room, STRUCTURE_LINK) >= max){ return; }

        var ctrl = room.controller;
        if(!this.hasNear(room, ctrl.pos, 2, STRUCTURE_LINK)){
            var spot = this.findBuildSpot(room, ctrl.pos, 1, 2, false, false);
            if(spot){ room.createConstructionSite(spot.x, spot.y, STRUCTURE_LINK); }
            return;
        }

        var sources = room.find(FIND_SOURCES);
        for(var i = 0; i < sources.length; i++){
            var container = sources[i].pos.findInRange(FIND_STRUCTURES, 1, {
                filter: s => s.structureType === STRUCTURE_CONTAINER
            })[0];
            if(!container){ continue; }
            if(this.hasNear(room, sources[i].pos, 2, STRUCTURE_LINK)){ continue; }
            var spot2 = this.findBuildSpot(room, container.pos, 1, 1, false, false);
            if(spot2){ room.createConstructionSite(spot2.x, spot2.y, STRUCTURE_LINK); return; }
        }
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
