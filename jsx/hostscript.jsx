$._ext_PPRO = {
    getActiveSequenceName: function() {
        try {
            if (app.project && app.project.activeSequence) return app.project.activeSequence.name;
            return "No Active Sequence";
        } catch(e) { return "Error: " + e.message; }
    },

    openFolderInExplorer: function(baseFolder, subFolderName, platform) {
        try {
            var targetFolder = "";
            if (baseFolder && baseFolder !== "") targetFolder = baseFolder;
            else {
                var projPath = new File(app.project.path);
                if(projPath.exists) targetFolder = projPath.parent.fsName;
            }

            if (targetFolder !== "") {
                if (subFolderName && subFolderName !== "") {
                    targetFolder = targetFolder + "/" + subFolderName.replace(/[^a-zA-Z0-9_\- ]/g, "_");
                }
                if (platform && platform !== "None" && platform !== "") {
                    targetFolder = targetFolder + "/" + platform;
                }
            }

            var f = new Folder(targetFolder);
            if (f.exists) { f.execute(); return "Opened"; }
            return "Not Found";
        } catch(e) { return "Error"; }
    },

    renderDirect: function(targetSeqName, presetType, extensionPath, baseFolder, subFolderName, rangeMode, platform) {
        try {
            var seq = null;
            var seqs = app.project.sequences;
            if (seqs && seqs.numSequences) {
                for (var i = 0; i < seqs.numSequences; i++) {
                    if (targetSeqName.indexOf(seqs[i].name) === 0) { seq = seqs[i]; break; }
                }
            }
            if (!seq) return "Error: Sequence not found.";

            var finalOutputFolder = "";
            if (baseFolder && baseFolder !== "") finalOutputFolder = baseFolder;
            else {
                var projPath = new File(app.project.path);
                if(!projPath.exists) return "Error: Please save project to use default folder.";
                finalOutputFolder = projPath.parent.fsName;
            }

            if (subFolderName && subFolderName !== "") {
                finalOutputFolder = finalOutputFolder + "/" + subFolderName.replace(/[^a-zA-Z0-9_\- ]/g, "_");
            }
            
            if (platform && platform !== "None" && platform !== "") {
                finalOutputFolder = finalOutputFolder + "/" + platform;
            }

            var customFolderObj = new Folder(finalOutputFolder);
            if (!customFolderObj.exists) customFolderObj.create();

            var safeSeqName = targetSeqName.replace(/[^a-zA-Z0-9_\-]/g, "_");
            var outFileObj = new File(finalOutputFolder + "/" + safeSeqName + "_" + presetType + ".mp4");
            var presetFile = new File(extensionPath + "/presets/" + presetType + ".epr");
            
            if(!presetFile.exists) return "Error: Preset missing at " + presetFile.fsName;
            if (outFileObj.exists) outFileObj.remove();

            var rangeInt = parseInt(rangeMode);
            if (isNaN(rangeInt)) rangeInt = 0;

            seq.exportAsMediaDirect(outFileObj.fsName, presetFile.fsName, rangeInt);
            $.sleep(1500); 
            
            var verifyFile = new File(outFileObj.fsName);
            if (!verifyFile.exists) return "Error: Render failed. File not found.";
            if (verifyFile.length === 0) return "Error: Render failed. File is corrupt (0 bytes).";
            
            var sizeMB = (verifyFile.length / (1024 * 1024)).toFixed(2);
            
            return "Success|" + sizeMB + "|" + outFileObj.fsName;
        } catch(e) { return "Error: " + e.message; }
    }
};