// During first boot the entrypoint briefly starts a standalone server for user setup.
const hello = db.hello();
if (hello.setName === "rs0" && hello.isWritablePrimary) quit(0);
if (hello.isreplicaset && !hello.setName) {
  const admin = db.getSiblingDB("admin");
  admin.auth(process.env.MONGO_INITDB_ROOT_USERNAME, process.env.MONGO_INITDB_ROOT_PASSWORD);
  admin.runCommand({
    replSetInitiate: { _id: "rs0", members: [{ _id: 0, host: "mongo:27017" }] },
  });
}
quit(1);
