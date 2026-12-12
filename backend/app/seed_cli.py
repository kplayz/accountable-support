from . import db, seed

engine = db.make_engine()
seed.reset_data(engine)
print(f"Sample data loaded into {db.database_path()}")
