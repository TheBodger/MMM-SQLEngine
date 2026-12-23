Module.register("MMM-SQLEngine", {

	defaults: {
		consumerids: ["MMFC1"],
		id: "MMSE1",
		payloadType: "RSS", //options RSS or NDTF
		showDOM: false, // show the data created in the on the MM display, location must be added into the module config if true otherwise MM will error out

		// If true, persist the in-memory sqlite table to disk after each save.
		saveToDisk: false,
		// Path to the on-disk sqlite database file that will receive the persisted `data` table.
		diskDBPath: "",

		refreshtype: "NEW", //options are NEW or FULL, NEW means send new data only , FULL means send all the data. This option needs to match the consumer config

		sqlParams: {
			sqlUseDB: false, // if true then the sqlDB and sqlDBName parameters must be provided and the database will be ready to attache and used in the query,
			sqlDB: "path/to/database.db", // provides ability to load a database from the filesystem that can then be used in the query
			sqlDBName: "myDB", // the name to give to the database when loading it into memory, this is the name that will be used in the query
			sqlQuery: "Select * from Data",
		},

		outputType: "RSS", //options RSS or NDTF, this is the type of data we will output to the consumer
		RSSTitle: "", //the title to use when RSS output is used
		RSSURL: "", //the URL to use when RSS output is used for the icon

	},

	/**
	 * Apply the default styles.
	 */
	//getStyles() {
	//	return ["template.css"]
	//},

	getScripts: function () {
		return [
			this.file("../MMM-Structures/MMM-Structures.js"), // this file will be loaded straight from the module folder.
		];
	},

	/**
	 * Pseudo-constructor for our module. Initialize stuff here.
	 */
	start() {
		this.sendNotificationToNodeHelper("CONFIG", { moduleinstance: this.identifier, config: this.config });
		this.sendNotificationToNodeHelper("STATUS", { moduleinstance: this.identifier });
	},

	//wait for all modules to be loaded before announcing we are ready

	announceReady: function (consumerID) {
		this.sendNotification("CONSUMER", consumerID);
	},

	/**
	 * Handle notifications received by the node helper.
	 * So we can communicate between the node helper and the module.
	 *
	 * @param {string} notification - The notification identifier.
	 * @param {any} payload - The payload data`returned by the node helper.
	 */
	socketNotificationReceived: function (notification, payload) {

		console.log(this.name + " received a socket notification: " + notification);// + " with payload:" + JSON.stringify(payload, null, 2));

		if (notification === "NEW_DATA") {
			if (this.identifier == payload.TargetInstanceID) { //only process updates that are for this module instance

				if (this.config.showDOM) {
					this.templateContent = `${JSON.stringify(payload.Payload)}`;
					this.updateDom();
				}

				//convert the node format payload to a consumer format payload
				var modulePayload = new InterModulePayload();
				modulePayload.SourceID = this.identifier; // the module instance that is sending the payload
				modulePayload.TargetID = this.config.consumerids[0]; // the module instance that is receiving the payload / may be a list of them !!
				modulePayload.PayloadType = payload.PayloadType; //options RSS or NDTF
				modulePayload.Payload = payload.Payload; // the payload itself, which is a JSON object

				this.sendNotification("PROVIDER_UPDATE", modulePayload);
				Log.log("Sent some new data @ ");
			}
		}
	},

	/**
	 * Render the page we're on.
	 */
	getDom() {
		const wrapper = document.createElement("div");
		wrapper.innerHTML = `<b>${this.identifier}</b><br/><p>${this.templateContent}</p>`;

		return wrapper;
	},

	sendNotificationToNodeHelper: function (notification, payload) {
		this.sendSocketNotification(notification, payload);
	},

	/**
	 * This is the place to receive notifications from other modules or the system.
	 *
	 * @param {string} notification The notification ID, it is preferred that it prefixes your module name
	 * @param {number} payload the payload type.
	 */
	notificationReceived(notification, payload, sender) {

		if (sender) {
			Log.log(this.identifier + " received a module notification: " + notification + " from sender: " + sender.name);
		} else {
			Log.log(this.identifier + " received a system notification: " + notification);
		}

		//if we get a notification that there is a consumer out there, if it one of our consumers, start processing
		//and mimic a response - we also want to start our cycles here - may have to handle some case of multipel restarts to a cycle
		//when we get multiple consumers to look after

		if (notification == "DOM_OBJECTS_CREATED") { //wait until now to ensure all providers started and ready

			var self = this;

			this.announceReady(this.config.id);
		}

		if (notification == "PROVIDER_UPDATE") {
			//some one said they have data, it might be for me !

			if (payload.TargetID == this.config.id) {

				Log.log("Got some new data @ ");

				payload.moduleinstance = this.identifier; //add the module instance id to the payload
				console.log("Payload size: " + JSON.stringify(payload).length + " bytes");
				this.sendNotificationToNodeHelper("PROCESS", payload); //send the data to the node helper

			}
		}
	}
});

