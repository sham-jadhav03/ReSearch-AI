// The official Mongo image runs this only when initializing an empty data volume.
db.getSiblingDB("research_compose").createUser({
  user: "research",
  pwd: process.env.MONGO_APP_PASSWORD,
  roles: [{ role: "readWrite", db: "research_compose" }],
});
