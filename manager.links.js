// Gestion de links (punto 5). No hace nada hasta que existen links (RCL 5+), asi
// que se "activa solo" al alcanzar el nivel. Clasifica los links por su posicion
// (controlador / almacen / fuente) y envia la energia de los links de fuente al
// link del controlador (prioridad) o del almacen.

var Cache = require('util.cache');

var linkManager = {

    run: function(room){
        var links = Cache.once('mylinks_' + room.name, function(){
            return room.find(FIND_MY_STRUCTURES, {filter: {structureType: STRUCTURE_LINK}});
        });
        if(links.length < 2){ return; }   // hacen falta al menos emisor + receptor

        var ctrl = room.controller;
        var storage = room.storage;
        var sources = room.find(FIND_SOURCES);

        var controllerLink = null, storageLink = null, senders = [];
        for(var i = 0; i < links.length; i++){
            var l = links[i];
            if(ctrl && l.pos.inRangeTo(ctrl.pos, 3)){
                controllerLink = l;
            } else if(storage && l.pos.inRangeTo(storage.pos, 2)){
                storageLink = l;
            } else {
                senders.push(l);   // el resto (junto a fuentes) son emisores
            }
        }

        for(var j = 0; j < senders.length; j++){
            var sender = senders[j];
            if(sender.cooldown > 0){ continue; }
            // esperar a tener al menos la mitad para no malgastar la transferencia
            if(sender.store[RESOURCE_ENERGY] < sender.store.getCapacity(RESOURCE_ENERGY) * 0.5){ continue; }

            var target = null;
            if(controllerLink && controllerLink.store.getFreeCapacity(RESOURCE_ENERGY) > 0){
                target = controllerLink;
            } else if(storageLink && storageLink.store.getFreeCapacity(RESOURCE_ENERGY) > 0){
                target = storageLink;
            }
            if(target){ sender.transferEnergy(target); }
        }
    }
};

module.exports = linkManager;
